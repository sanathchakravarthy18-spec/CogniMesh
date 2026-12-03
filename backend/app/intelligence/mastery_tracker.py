from app.intelligence.learning_events import record_learning_event
from app.intelligence.models import LearningEvent, MasteryRecord


def _compute_status(score: float, evidence_count: int, corroborated_count: int, has_weakness: bool) -> str:
    if evidence_count <= 0:
        return MasteryRecord.MasteryStatus.UNSEEN
    if has_weakness and score < 0.65:
        return MasteryRecord.MasteryStatus.NEEDS_REINFORCEMENT
    if score >= 0.8 and evidence_count >= 2 and corroborated_count >= 1:
        return MasteryRecord.MasteryStatus.MASTERED
    if score >= 0.5 or evidence_count >= 2:
        return MasteryRecord.MasteryStatus.DEVELOPING
    return MasteryRecord.MasteryStatus.EXPLORING


def record_evidence_and_update_mastery(
    *,
    student_id: str,
    concept_id: str,
    evidence_score: float,
    evidence_type: str,
    summary: str = "",
    has_weakness: bool = False,
    corroborates_existing: bool = False,
    emit_event: bool = True,
) -> MasteryRecord:
    student_id = (student_id or "").strip()
    concept_id = (concept_id or "").strip()
    if not student_id or not concept_id:
        raise ValueError("student_id and concept_id are required to update mastery.")

    clamped_score = max(0.0, min(1.0, float(evidence_score)))

    record, _ = MasteryRecord.objects.get_or_create(
        student_id=student_id,
        concept_id=concept_id,
        defaults={
            "mastery_status": MasteryRecord.MasteryStatus.EXPLORING,
            "mastery_score": clamped_score,
            "evidence_count": 0,
            "corroborated_count": 0,
        },
    )

    prev_count = record.evidence_count
    new_count = prev_count + 1
    # Blend prior score with new evidence (weighted slightly toward recent evidence)
    blended_score = (
        clamped_score
        if prev_count == 0
        else round((record.mastery_score * prev_count * 0.7 + clamped_score * (new_count * 0.3 + 0.7)) / (prev_count * 0.7 + new_count * 0.3 + 0.7), 4)
    )
    blended_score = max(0.0, min(1.0, blended_score))

    new_corroborated = record.corroborated_count + (1 if (corroborates_existing or prev_count >= 1) else 0)
    new_status = _compute_status(blended_score, new_count, new_corroborated, has_weakness)

    record.mastery_score = blended_score
    record.evidence_count = new_count
    record.corroborated_count = new_corroborated
    record.mastery_status = new_status
    if summary:
        record.last_evidence_summary = summary.strip()
    record.save()

    if emit_event:
        record_learning_event(
            student_id=student_id,
            concept_id=concept_id,
            event_type=LearningEvent.EventType.MASTERY_UPDATED,
            source_module="intelligence.mastery_tracker",
            details={
                "evidence_type": evidence_type,
                "evidence_score": clamped_score,
                "mastery_score": record.mastery_score,
                "mastery_status": record.mastery_status,
                "evidence_count": record.evidence_count,
                "corroborated_count": record.corroborated_count,
                "summary": record.last_evidence_summary,
            },
        )

    return record
