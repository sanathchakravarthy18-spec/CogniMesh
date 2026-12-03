from app.intelligence.knowledge_gap import get_student_knowledge_gaps
from app.intelligence.models import LearningEvent, MasteryRecord


def build_learning_twin(*, student_id: str) -> dict:
    student_id = (student_id or "").strip()
    if not student_id:
        raise ValueError("student_id is required to build Learning Twin.")

    mastery_qs = MasteryRecord.objects.filter(student_id=student_id).order_by("concept_id")
    gaps = get_student_knowledge_gaps(student_id=student_id)
    recent_events = LearningEvent.objects.filter(student_id=student_id).order_by("-created_at")[:10]

    concepts = []
    total_score = 0.0
    for m in mastery_qs:
        total_score += m.mastery_score
        concepts.append(
            {
                "concept_id": m.concept_id,
                "mastery_status": m.mastery_status,
                "mastery_score": m.mastery_score,
                "evidence_count": m.evidence_count,
                "corroborated_count": m.corroborated_count,
                "last_evidence_summary": m.last_evidence_summary,
                "updated_at": m.updated_at.isoformat(),
            }
        )

    avg_mastery = round(total_score / len(concepts), 4) if concepts else 0.0
    corroborated_gaps = [g for g in gaps if g["is_corroborated"]]

    return {
        "student_id": student_id,
        "overall_mastery_score": avg_mastery,
        "tracked_concepts_count": len(concepts),
        "corroborated_gaps_count": len(corroborated_gaps),
        "active_gaps_count": len(gaps),
        "concepts": concepts,
        "knowledge_gaps": gaps,
        "recent_activity_count": len(recent_events),
    }
