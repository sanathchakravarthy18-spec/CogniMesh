from app.intelligence.models import LearningEvent


def build_cognitive_replay(
    *,
    student_id: str,
    concept_id: str | None = None,
) -> dict:
    student_id = (student_id or "").strip()
    if not student_id:
        raise ValueError("student_id is required to build cognitive replay.")

    qs = LearningEvent.objects.filter(student_id=student_id)
    if concept_id and concept_id.strip():
        qs = qs.filter(concept_id=concept_id.strip())

    events = qs.order_by("created_at", "event_id")

    timeline = []
    for index, ev in enumerate(events, start=1):
        timeline.append(
            {
                "step": index,
                "event_id": str(ev.event_id),
                "student_id": ev.student_id,
                "concept_id": ev.concept_id,
                "event_type": ev.event_type,
                "source_module": ev.source_module,
                "details": ev.details,
                "created_at": ev.created_at.isoformat(),
            }
        )

    return {
        "student_id": student_id,
        "concept_id": concept_id.strip() if concept_id and concept_id.strip() else None,
        "total_events": len(timeline),
        "timeline": timeline,
    }
