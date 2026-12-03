from django.utils import timezone
from app.intelligence.models import LearningEvent


def record_learning_event(
    *,
    student_id: str,
    concept_id: str,
    event_type: str,
    details: dict | None = None,
    source_module: str = "intelligence",
    created_at=None,
) -> LearningEvent:
    student_id = (student_id or "").strip()
    concept_id = (concept_id or "").strip()
    event_type = (event_type or "").strip()

    if not student_id:
        raise ValueError("student_id is required to record a learning event.")
    if not concept_id:
        raise ValueError("concept_id is required to record a learning event.")
    if not event_type:
        raise ValueError("event_type is required to record a learning event.")

    valid_types = {choice.value for choice in LearningEvent.EventType}
    if event_type not in valid_types:
        raise ValueError(f"Unsupported event_type '{event_type}'. Allowed: {sorted(valid_types)}")

    return LearningEvent.objects.create(
        student_id=student_id,
        concept_id=concept_id,
        event_type=event_type,
        source_module=(source_module or "intelligence").strip(),
        details=details if isinstance(details, dict) else {},
        created_at=created_at or timezone.now(),
    )
