from app.intelligence.learning_events import record_learning_event
from app.intelligence.models import KnowledgeGapSignal, LearningEvent


def record_gap_evidence(
    *,
    student_id: str,
    concept_id: str,
    description: str,
    misconception_tag: str = "",
    evidence_ref: str = "",
    emit_event: bool = True,
) -> KnowledgeGapSignal:
    student_id = (student_id or "").strip()
    concept_id = (concept_id or "").strip()
    description = (description or "").strip()
    misconception_tag = (misconception_tag or "").strip()

    if not student_id or not concept_id or not description:
        raise ValueError("student_id, concept_id, and description are required for a knowledge gap signal.")

    existing = KnowledgeGapSignal.objects.filter(
        student_id=student_id,
        concept_id=concept_id,
        resolved=False,
    )
    if misconception_tag:
        existing = existing.filter(misconception_tag__iexact=misconception_tag)

    gap = existing.first()
    refs = list(gap.evidence_refs) if (gap and isinstance(gap.evidence_refs, list)) else []
    if evidence_ref and evidence_ref not in refs:
        refs.append(evidence_ref)

    if gap:
        gap.evidence_count += 1
        gap.is_corroborated = gap.evidence_count >= 2 or len(refs) >= 2
        gap.description = description
        gap.evidence_refs = refs
        gap.save()
    else:
        gap = KnowledgeGapSignal.objects.create(
            student_id=student_id,
            concept_id=concept_id,
            misconception_tag=misconception_tag or "conceptual_gap",
            description=description,
            evidence_count=1,
            is_corroborated=False,
            evidence_refs=refs,
            resolved=False,
        )

    if emit_event:
        record_learning_event(
            student_id=student_id,
            concept_id=concept_id,
            event_type=LearningEvent.EventType.GAP_FLAGGED,
            source_module="intelligence.knowledge_gap",
            details={
                "gap_id": str(gap.gap_id),
                "misconception_tag": gap.misconception_tag,
                "description": gap.description,
                "evidence_count": gap.evidence_count,
                "is_corroborated": gap.is_corroborated,
            },
        )

    return gap


def get_student_knowledge_gaps(*, student_id: str, concept_id: str | None = None, corroborated_only: bool = False) -> list[dict]:
    student_id = (student_id or "").strip()
    if not student_id:
        raise ValueError("student_id is required to fetch knowledge gaps.")

    qs = KnowledgeGapSignal.objects.filter(student_id=student_id, resolved=False)
    if concept_id and concept_id.strip():
        qs = qs.filter(concept_id=concept_id.strip())
    if corroborated_only:
        qs = qs.filter(is_corroborated=True)

    return [
        {
            "gap_id": str(g.gap_id),
            "student_id": g.student_id,
            "concept_id": g.concept_id,
            "misconception_tag": g.misconception_tag,
            "description": g.description,
            "evidence_count": g.evidence_count,
            "is_corroborated": g.is_corroborated,
            "evidence_refs": g.evidence_refs,
            "updated_at": g.updated_at.isoformat(),
        }
        for g in qs
    ]
