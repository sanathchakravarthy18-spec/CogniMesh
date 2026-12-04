import math

from django.db.models import Count, Q

from .models import LearningEvent


DIFFICULTY_LEVELS = ("easy", "medium", "hard")
PERFORMANCE_WINDOW = 5
MIN_ATTEMPTS_FOR_ADAPTATION = 2
STRONG_PERFORMANCE_THRESHOLD = 80.0
LOW_PERFORMANCE_THRESHOLD = 50.0


def validate_student_id(student_id):
    if not isinstance(student_id, str) or not student_id.strip():
        raise ValueError("A learner ID is required for adaptive history.")

    student_id = student_id.strip()
    if len(student_id) > 100:
        raise ValueError("Learner ID must be 100 characters or fewer.")

    return student_id


def normalize_difficulty(difficulty):
    if not isinstance(difficulty, str):
        raise ValueError("Difficulty must be easy, medium, or hard.")

    difficulty = difficulty.strip().lower()
    if difficulty not in DIFFICULTY_LEVELS:
        raise ValueError("Difficulty must be easy, medium, or hard.")

    return difficulty


def adapt_difficulty(current_difficulty, recent_scores):
    """Move one level at a time after multiple recent attempts."""
    current_difficulty = normalize_difficulty(current_difficulty)
    scores = []
    for score in recent_scores[:PERFORMANCE_WINDOW]:
        if (
            isinstance(score, bool)
            or not isinstance(score, (int, float))
            or not math.isfinite(score)
            or not 0 <= score <= 100
        ):
            raise ValueError("Recent scores must be between 0 and 100.")
        scores.append(float(score))

    if len(scores) < MIN_ATTEMPTS_FOR_ADAPTATION:
        return current_difficulty

    average_score = sum(scores) / len(scores)
    current_index = DIFFICULTY_LEVELS.index(current_difficulty)

    if average_score >= STRONG_PERFORMANCE_THRESHOLD:
        return DIFFICULTY_LEVELS[min(current_index + 1, len(DIFFICULTY_LEVELS) - 1)]

    if average_score < LOW_PERFORMANCE_THRESHOLD:
        return DIFFICULTY_LEVELS[max(current_index - 1, 0)]

    return current_difficulty


def _attempt_queryset(student_id, concept_id=None):
    events = LearningEvent.objects.filter(
        student_id=student_id,
        event_type="assessment_attempt",
    )
    if concept_id:
        events = events.filter(concept_id=concept_id)
    return events


def _summary(events):
    counts = events.aggregate(
        total=Count("pk"),
        correct=Count("pk", filter=Q(event_data__status="correct")),
    )
    total = counts["total"] or 0
    correct = counts["correct"] or 0

    return {
        "total_questions_attempted": total,
        "correct_answers": correct,
        "incorrect_answers": total - correct,
        "accuracy_percentage": round(correct * 100 / total, 2) if total else 0.0,
    }


def _score_from_event(event_data):
    score = event_data.get("score_percentage", 0)
    if (
        isinstance(score, bool)
        or not isinstance(score, (int, float))
        or not math.isfinite(score)
        or not 0 <= score <= 100
    ):
        return 0.0
    return float(score)


def _recent_attempts(events):
    recent = events.order_by("-timestamp", "-pk").values_list(
        "event_data",
        flat=True,
    )[:PERFORMANCE_WINDOW]

    return [
        {
            "status": event_data.get("status", "incorrect"),
            "score_percentage": _score_from_event(event_data),
            "difficulty": event_data.get("difficulty", "easy"),
            "next_difficulty": event_data.get("next_difficulty", "easy"),
        }
        for event_data in recent
    ]


def _latest_event_data(events):
    return (
        events.order_by("-timestamp", "-pk")
        .values_list("event_data", flat=True)
        .first()
        or {}
    )


def _recommendation(
    concept_id,
    current_difficulty,
    next_difficulty,
    recent_attempts,
    prerequisite_concepts,
):
    recent_scores = [
        attempt["score_percentage"] for attempt in recent_attempts
    ]

    if len(recent_scores) >= 2 and all(
        score < LOW_PERFORMANCE_THRESHOLD for score in recent_scores[:2]
    ):
        prerequisites = [
            concept for concept in prerequisite_concepts
            if isinstance(concept, str) and concept.strip()
        ]
        review = ", ".join(prerequisites) or f"the foundations of {concept_id}"
        return {
            "type": "prerequisite_review",
            "title": "Review prerequisites before continuing",
            "message": (
                f"Recent scores show this concept needs reinforcement. Review "
                f"{review}, then continue with {next_difficulty} questions."
            ),
            "prerequisite_concepts": prerequisites,
        }

    if DIFFICULTY_LEVELS.index(next_difficulty) > DIFFICULTY_LEVELS.index(
        current_difficulty
    ):
        return {
            "type": "challenge",
            "title": "Ready for a challenge",
            "message": (
                f"Your recent performance is strong. Try {next_difficulty} "
                "questions on this concept."
            ),
            "prerequisite_concepts": [],
        }

    if DIFFICULTY_LEVELS.index(next_difficulty) < DIFFICULTY_LEVELS.index(
        current_difficulty
    ):
        return {
            "type": "targeted_practice",
            "title": "Strengthen the fundamentals",
            "message": (
                f"Review the key steps, then practise with {next_difficulty} "
                "questions before moving up again."
            ),
            "prerequisite_concepts": [],
        }

    return {
        "type": "practice",
        "title": "Keep practising",
        "message": (
            f"Continue with {next_difficulty} questions to build consistent "
            "understanding."
        ),
        "prerequisite_concepts": [],
    }


def get_assessment_progress(student_id, selected_concept_id=None):
    student_id = validate_student_id(student_id)
    all_attempts = _attempt_queryset(student_id)
    concept_rows = all_attempts.values("concept_id").annotate(
        total=Count("pk"),
        correct=Count("pk", filter=Q(event_data__status="correct")),
    ).order_by("concept_id")

    concept_performance = []
    for row in concept_rows:
        concept_events = all_attempts.filter(concept_id=row["concept_id"])
        latest = _latest_event_data(concept_events)
        current_difficulty = latest.get("next_difficulty", "easy")
        if current_difficulty not in DIFFICULTY_LEVELS:
            current_difficulty = "easy"
        total = row["total"]
        correct = row["correct"]
        concept_performance.append({
            "concept_id": row["concept_id"],
            "total_questions_attempted": total,
            "correct_answers": correct,
            "incorrect_answers": total - correct,
            "accuracy_percentage": (
                round(correct * 100 / total, 2) if total else 0.0
            ),
            "current_difficulty": current_difficulty,
        })

    selected_concept = None
    if selected_concept_id:
        selected_events = all_attempts.filter(concept_id=selected_concept_id)
        selected_summary = _summary(selected_events)
        latest = _latest_event_data(selected_events)
        current_difficulty = latest.get("next_difficulty", "easy")
        if current_difficulty not in DIFFICULTY_LEVELS:
            current_difficulty = "easy"

        recent_attempts = _recent_attempts(selected_events)
        prerequisites = latest.get("prerequisite_concepts", [])
        if not isinstance(prerequisites, list):
            prerequisites = []
        recommendation = latest.get("recommendation")
        if not isinstance(recommendation, dict):
            recommendation = _recommendation(
                selected_concept_id,
                current_difficulty,
                current_difficulty,
                recent_attempts,
                prerequisites,
            )
        selected_concept = {
            "concept_id": selected_concept_id,
            **selected_summary,
            "current_difficulty": current_difficulty,
            "recommendation": recommendation,
        }

    return {
        "overall": _summary(all_attempts),
        "selected_concept": selected_concept,
        "concept_performance": concept_performance,
    }


def record_assessment_attempt(
    student_id,
    concept_id,
    question,
    student_answer,
    evaluation,
    prerequisite_concepts=None,
):
    student_id = validate_student_id(student_id)
    if not isinstance(concept_id, str) or not concept_id.strip():
        raise ValueError("A concept ID is required for adaptive history.")

    concept_id = concept_id.strip()
    if len(concept_id) > 100:
        raise ValueError("Concept ID must be 100 characters or fewer.")
    if not isinstance(question, dict):
        raise ValueError("A valid question is required for adaptive history.")
    if not isinstance(student_answer, str) or not student_answer.strip():
        raise ValueError("A student answer is required for adaptive history.")
    if not isinstance(evaluation, dict):
        raise ValueError("A valid evaluation is required for adaptive history.")

    status = evaluation.get("status")
    if status not in {"correct", "partially_correct", "incorrect"}:
        raise ValueError("Evaluation status is invalid.")

    score = evaluation.get("score_percentage")
    if (
        isinstance(score, bool)
        or not isinstance(score, (int, float))
        or not math.isfinite(score)
        or not 0 <= score <= 100
    ):
        raise ValueError("Evaluation score must be between 0 and 100.")

    current_difficulty = normalize_difficulty(
        question.get("difficulty", "easy")
    )
    previous_events = list(
        _attempt_queryset(student_id, concept_id)
        .order_by("-timestamp", "-pk")
        .values_list("event_data", flat=True)[:PERFORMANCE_WINDOW - 1]
    )
    same_difficulty_events = [
        event_data
        for event_data in previous_events
        if event_data.get("difficulty") == current_difficulty
    ]
    recent_scores = [float(score)] + [
        _score_from_event(event_data)
        for event_data in same_difficulty_events
    ]
    next_difficulty = adapt_difficulty(current_difficulty, recent_scores)

    prerequisites = prerequisite_concepts or question.get(
        "prerequisite_concepts",
        [],
    )
    if not isinstance(prerequisites, list):
        raise ValueError("Prerequisite concepts must be a list.")
    prerequisites = [
        item.strip()
        for item in prerequisites
        if isinstance(item, str) and item.strip()
    ][:12]

    recent_attempts = [
        {
            "status": status,
            "score_percentage": float(score),
            "difficulty": current_difficulty,
            "next_difficulty": next_difficulty,
        },
        *[
            {
                "status": event_data.get("status", "incorrect"),
                "score_percentage": _score_from_event(event_data),
                "difficulty": event_data.get("difficulty", "easy"),
                "next_difficulty": event_data.get("next_difficulty", "easy"),
            }
            for event_data in same_difficulty_events
        ],
    ][:PERFORMANCE_WINDOW]
    recommendation = _recommendation(
        concept_id,
        current_difficulty,
        next_difficulty,
        recent_attempts,
        prerequisites,
    )

    LearningEvent.objects.create(
        student_id=student_id,
        concept_id=concept_id,
        event_type="assessment_attempt",
        event_data={
            "question_id": question.get("question_id", ""),
            "question": question.get("question", ""),
            "student_answer": student_answer.strip(),
            "status": status,
            "marks_awarded": evaluation.get("marks_awarded", 0),
            "max_marks": evaluation.get("max_marks", 0),
            "score_percentage": float(score),
            "difficulty": current_difficulty,
            "next_difficulty": next_difficulty,
            "misconception_analysis": evaluation.get(
                "misconception_analysis",
                {},
            ),
            "prerequisite_concepts": prerequisites,
            "recommendation": recommendation,
        },
    )

    return {
        "progress": get_assessment_progress(student_id, concept_id),
        "next_difficulty": next_difficulty,
        "recommendation": recommendation,
    }


def get_generation_context(student_id, concept_id):
    student_id = validate_student_id(student_id)
    progress = get_assessment_progress(student_id, concept_id)
    selected_concept = progress["selected_concept"]
    recent_events = list(
        _attempt_queryset(student_id, concept_id)
        .order_by("-timestamp", "-pk")
        .values_list("event_data", flat=True)[:PERFORMANCE_WINDOW]
    )

    previous_performance = {
        "total_questions_attempted": (
            selected_concept["total_questions_attempted"]
        ),
        "accuracy_percentage": selected_concept["accuracy_percentage"],
        "recent_attempts": [
            {
                "status": event_data.get("status", "incorrect"),
                "score_percentage": _score_from_event(event_data),
                "difficulty": event_data.get("difficulty", "easy"),
            }
            for event_data in recent_events
        ],
    }
    return progress, previous_performance
