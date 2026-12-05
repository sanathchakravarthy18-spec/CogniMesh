import json
import re
from datetime import timedelta
import uuid

from django.db import transaction
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from django.shortcuts import get_object_or_404
from django.utils import timezone

from app.tutor.voice_learning_agent import process_voice_question
from app.tutor.assessment_engine import (
    generate_questions,
    evaluate_answer,
    evaluate_teach_back,
)
from app.tutor.tutor_agent import generate_follow_up
from app.syllabus.models import Concept, Syllabus
from app.intelligence.models import LearningEvent, LearningSession, StudentMastery
from app.tutor.models import AssessmentAttempt, VivaSession
from app.tutor.viva_engine import (
    adapt_difficulty,
    evaluate_answer_and_follow_up,
    evaluate_viva,
    generate_initial_question,
)





@api_view(["POST"])
def explain_concept(request):
    """Return a concise, beginner-friendly explanation for a concept."""
    concept_id = request.data.get("concept_id")
    concept_title = request.data.get("concept_title")
    concept_description = request.data.get("concept_description", "")

    concept = concept_title or concept_id
    if not isinstance(concept, str) or not concept.strip():
        return Response(
            {"error": "A concept ID or title is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        from app.tutor.tutor_agent import explain_concept as generate_explanation

        explanation = generate_explanation(
            concept=concept.strip(),
            learner_level=request.data.get("learner_level", "beginner"),
            language=request.data.get("language", "English"),
        )
        return Response(
            {
                "concept_id": concept_id or concept.strip(),
                "explanation": explanation,
                "example": (
                    concept_description
                    if isinstance(concept_description, str)
                    and concept_description.strip()
                    else f"Work through {concept.strip()} with a small example."
                ),
                "takeaway": f"Remember the main rule behind {concept.strip()}.",
                "socratic_question": (
                    f"What happens in {concept.strip()} if a key assumption changes?"
                ),
            },
            status=status.HTTP_200_OK,
        )
    except ValueError as error:
        return Response(
            {"error": str(error)},
            status=status.HTTP_400_BAD_REQUEST,
        )
    except RuntimeError as error:
        return Response(
            {"success": False, "error": str(error)},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )


@api_view(["POST"])
def generate_assessment(request):
    """
    Generate assessment questions using the AI Assessment Engine.
    """

    student_id = request.data.get("student_id")
    concept_id = request.data.get("concept_id")
    attempt_id = request.data.get("attempt_id")
    learner_level = request.data.get("learner_level", "beginner")
    difficulty = request.data.get("difficulty", "easy")
    num_questions = request.data.get("num_questions", 5)

    if not isinstance(student_id, str) or not student_id.strip() or len(student_id.strip()) > 100:
        return Response({"error": "A valid student_id is required."}, status=status.HTTP_400_BAD_REQUEST)
    if not isinstance(concept_id, str) or not isinstance(attempt_id, str):
        return Response({"error": "A valid concept and attempt are required."}, status=status.HTTP_400_BAD_REQUEST)
    if difficulty not in ("easy", "medium", "hard"):
        return Response({"error": "Difficulty must be easy, medium, or hard."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        concept_uuid = uuid.UUID(concept_id)
        attempt_uuid = uuid.UUID(attempt_id)
        concept = Concept.objects.select_related("module__syllabus").get(
            concept_id=concept_uuid,
            module__syllabus__status="processed",
        )
    except (ValueError, TypeError, Concept.DoesNotExist):
        return Response(
            {"error": "A valid concept and attempt are required."},
            status=status.HTTP_400_BAD_REQUEST
        )
    if AssessmentAttempt.objects.filter(attempt_id=attempt_uuid).exists():
        return Response({"error": "This assessment attempt already exists."}, status=status.HTTP_409_CONFLICT)

    try:
        num_questions = int(num_questions)
        source_context = concept.module.syllabus.extracted_text[:12000]

        result = generate_questions(
            concept=concept.title,
            learner_level=learner_level,
            difficulty=difficulty,
            num_questions=num_questions,
            context=source_context
        )

        questions = result["questions"]
        attempt = AssessmentAttempt.objects.create(
            attempt_id=attempt_uuid,
            student_id=student_id.strip(),
            concept_id=str(concept.concept_id),
            concept_title=concept.title,
            difficulty=difficulty,
            questions=questions,
        )
        safe_questions = [
            {
                key: question[key]
                for key in (
                    "question_number",
                    "question",
                    "question_type",
                    "options",
                    "marks",
                    "concept_tested",
                    "difficulty",
                )
                if key in question
            }
            for question in attempt.questions
        ]
        return Response({
            "attempt_id": str(attempt.attempt_id),
            "concept": attempt.concept_title,
            "difficulty": attempt.difficulty,
            "questions": safe_questions,
        }, status=status.HTTP_201_CREATED)

    except (ValueError, TypeError) as error:
        return Response(
            {"error": str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )

    except Exception as error:
        return Response(
            {"error": f"Assessment generation failed: {error}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(["POST"])
def evaluate_assessment(request):
    """
    Evaluate a student's answer and detect misconceptions.
    """

    student_id = request.data.get("student_id")
    attempt_id = request.data.get("attempt_id")
    question_number = request.data.get("question_number")
    student_answer = request.data.get("student_answer")
    learner_level = request.data.get("learner_level", "beginner")

    if not isinstance(student_id, str) or not student_id.strip() or len(student_id.strip()) > 100:
        return Response({"error": "A valid student_id is required."}, status=status.HTTP_400_BAD_REQUEST)
    if not isinstance(attempt_id, str):
        return Response({"error": "A valid assessment attempt is required."}, status=status.HTTP_400_BAD_REQUEST)
    try:
        attempt_uuid = uuid.UUID(attempt_id)
    except (ValueError, TypeError):
        return Response(
            {"error": "A valid assessment attempt is required."},
            status=status.HTTP_400_BAD_REQUEST
        )
    try:
        question_number = int(question_number)
    except (TypeError, ValueError):
        question_number = 0
    if isinstance(request.data.get("question_number"), bool) or question_number < 1:
        return Response({"error": "A valid question number is required."}, status=status.HTTP_400_BAD_REQUEST)
    if not isinstance(student_answer, str) or not student_answer.strip():
        return Response(
            {"error": "Student answer is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    attempt = AssessmentAttempt.objects.filter(
        attempt_id=attempt_uuid,
        student_id=student_id.strip(),
    ).first()
    if not attempt:
        return Response({"error": "Assessment attempt not found."}, status=status.HTTP_404_NOT_FOUND)

    question_key = str(question_number)
    existing = attempt.evaluations.get(question_key)
    if existing:
        if existing["student_answer"] != student_answer.strip():
            return Response({"error": "This question has already been submitted."}, status=status.HTTP_409_CONFLICT)
        return Response(
            {**existing["evaluation"], "completed": attempt.status == AssessmentAttempt.Status.COMPLETED},
            status=status.HTTP_200_OK,
        )
    if attempt.status != AssessmentAttempt.Status.IN_PROGRESS:
        return Response({"error": "This assessment attempt has ended."}, status=status.HTTP_409_CONFLICT)
    question = next(
        (
            item for item in attempt.questions
            if item.get("question_number") == question_number
        ),
        None,
    )
    if not question:
        return Response({"error": "Question does not belong to this assessment attempt."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        result = evaluate_answer(
            question=question,
            student_answer=student_answer,
            learner_level=learner_level
        )

        evaluations = dict(attempt.evaluations)
        evaluations[question_key] = {
            "student_answer": student_answer.strip(),
            "evaluation": result,
        }
        attempt.evaluations = evaluations
        if len(evaluations) == len(attempt.questions):
            attempt.status = AssessmentAttempt.Status.COMPLETED
            attempt.completed_at = timezone.now()
            attempt.save(update_fields=["evaluations", "status", "completed_at"])
        else:
            attempt.save(update_fields=["evaluations"])

        return Response({
            **result,
            "completed": attempt.status == AssessmentAttempt.Status.COMPLETED,
        }, status=status.HTTP_200_OK)

    except ValueError as error:
        return Response(
            {"error": str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )

    except RuntimeError:
        return Response(
            {"error": "Assessment evaluation is temporarily unavailable."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    except Exception as error:
        return Response(
            {"error": f"Assessment evaluation failed: {error}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(["POST"])
def assessment_integrity_event(request):
    student_id = request.data.get("student_id")
    concept_id = request.data.get("concept_id")
    attempt_id = request.data.get("attempt_id")
    event_type = request.data.get("event_type")
    allowed_events = {
        "copy_attempt",
        "cut_attempt",
        "paste_attempt",
        "context_menu_attempt",
        "selection_attempt",
        "focus_lost",
        "tab_hidden",
        "fullscreen_exit",
        "screenshot_shortcut",
        "print_shortcut",
        "devtools_shortcut",
    }

    if not isinstance(student_id, str) or not student_id.strip() or len(student_id.strip()) > 100:
        return Response({"error": "A valid student_id is required."}, status=status.HTTP_400_BAD_REQUEST)
    if not isinstance(concept_id, str) or not isinstance(attempt_id, str):
        return Response({"error": "A valid concept and attempt are required."}, status=status.HTTP_400_BAD_REQUEST)
    if not isinstance(event_type, str) or event_type not in allowed_events:
        return Response({"error": "Unsupported assessment integrity event."}, status=status.HTTP_400_BAD_REQUEST)
    try:
        attempt_uuid = uuid.UUID(attempt_id)
        concept_uuid = uuid.UUID(concept_id)
        concept = Concept.objects.get(concept_id=concept_uuid)
    except (ValueError, TypeError, Concept.DoesNotExist):
        return Response({"error": "A valid concept and attempt are required."}, status=status.HTTP_400_BAD_REQUEST)
    if not AssessmentAttempt.objects.filter(
        attempt_id=attempt_uuid,
        student_id=student_id.strip(),
        concept_id=str(concept.concept_id),
    ).exists():
        return Response({"error": "Assessment attempt not found."}, status=status.HTTP_404_NOT_FOUND)

    event = LearningEvent.objects.create(
        student_id=student_id.strip(),
        concept_id=str(concept.concept_id),
        event_type="assessment_integrity_violation",
        event_data={
            "attempt_id": str(attempt_uuid),
            "violation_type": event_type,
        },
    )
    return Response(
        {"recorded": True, "event_id": event.pk},
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
def voice_learning(request):
    transcript = request.data.get("transcript", "")
    learner_level = request.data.get("learner_level", "beginner")
    language = request.data.get("language", "English")
    concept_id = request.data.get("concept_id")
    concept_title = request.data.get("concept_title")

    try:
        result = process_voice_question(
            transcript=transcript,
            learner_level=learner_level,
            language=language,
            concept_id=concept_id,
            concept_title=concept_title,
        )
        return Response(result, status=status.HTTP_200_OK)

    except ValueError as error:
        return Response(
            {"success": False, "error": str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )

    except RuntimeError as error:
        return Response(
            {"success": False, "error": str(error)},
            status=status.HTTP_503_SERVICE_UNAVAILABLE
        )

    except Exception:
        return Response(
            {
                "success": False,
                "error": "AI Voice Tutor is temporarily unavailable.",
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

@api_view(["POST"])
def socratic_teach_back(request):
    if request.data.get("evaluation_mode") != "teach_back":
        concept = request.data.get("concept", "")
        student_answer = request.data.get("student_answer", "")
        if not isinstance(concept, str) or not concept.strip():
            return Response({"error": "Concept is required."}, status=status.HTTP_400_BAD_REQUEST)
        if not isinstance(student_answer, str) or not student_answer.strip():
            return Response({"error": "Student explanation is required."}, status=status.HTTP_400_BAD_REQUEST)
        analysis = generate_follow_up(
            concept=concept.strip(),
            student_answer=student_answer.strip(),
            original_question=request.data.get("original_question", ""),
        )
        return Response({"analysis": analysis}, status=status.HTTP_200_OK)

    student_id = request.data.get("student_id")
    if not isinstance(student_id, str) or not student_id.strip() or len(student_id.strip()) > 100:
        return Response({"error": "A valid student_id is required."}, status=status.HTTP_400_BAD_REQUEST)

    concept_id = request.data.get("concept_id", "")
    concept_title = request.data.get("concept", "")
    reference_explanation = request.data.get("reference_explanation", "")
    if not isinstance(concept_id, str) or len(concept_id.strip()) > 100:
        return Response({"error": "Select a valid concept."}, status=status.HTTP_400_BAD_REQUEST)
    if not isinstance(concept_title, str) or not concept_title.strip():
        return Response({"error": "Concept is required."}, status=status.HTTP_400_BAD_REQUEST)

    if concept_id.strip():
        try:
            concept_uuid = uuid.UUID(concept_id.strip())
        except ValueError:
            concept_uuid = None
        if concept_uuid:
            try:
                syllabus_concept = Concept.objects.select_related(
                    "module__syllabus"
                ).get(
                    concept_id=concept_uuid,
                    module__syllabus__status="processed",
                )
            except Concept.DoesNotExist:
                return Response({"error": "Select a topic from a processed syllabus."}, status=status.HTTP_400_BAD_REQUEST)
            concept_title = syllabus_concept.title
            reference_explanation = "\n\n".join(
                section.strip()
                for section in (
                    syllabus_concept.title,
                    syllabus_concept.description,
                    syllabus_concept.module.description,
                    syllabus_concept.module.syllabus.extracted_text[:12000],
                )
                if section and section.strip()
            )
            concept_id = str(syllabus_concept.concept_id)
        elif not isinstance(reference_explanation, str) or not reference_explanation.strip():
            return Response({"error": "Reference learning material is required."}, status=status.HTTP_400_BAD_REQUEST)

    if not isinstance(reference_explanation, str) or not reference_explanation.strip():
        return Response({"error": "Reference learning material is required."}, status=status.HTTP_400_BAD_REQUEST)
    if len(reference_explanation) > 20000:
        return Response({"error": "Reference learning material is too long."}, status=status.HTTP_400_BAD_REQUEST)

    student_answer = request.data.get("student_answer", "")
    if not isinstance(student_answer, str) or not student_answer.strip():
        return Response({"error": "Explain your understanding before submitting."}, status=status.HTTP_400_BAD_REQUEST)

    input_mode = request.data.get("input_mode", "typed")
    if input_mode not in ("typed", "voice_transcript"):
        return Response({"error": "Input mode must be typed or voice_transcript."}, status=status.HTTP_400_BAD_REQUEST)
    language = request.data.get("language", "English")
    if not isinstance(language, str) or not language.strip() or len(language) > 50:
        return Response({"error": "Choose a valid language."}, status=status.HTTP_400_BAD_REQUEST)
    original_question = request.data.get("original_question", "")
    if not isinstance(original_question, str) or len(original_question) > 4000:
        return Response({"error": "Original question must be 4000 characters or fewer."}, status=status.HTTP_400_BAD_REQUEST)

    learning_preference = request.data.get("learning_preference", "mixed")
    try:
        evaluation = evaluate_teach_back(
            concept=concept_title.strip(),
            reference_explanation=reference_explanation.strip(),
            student_explanation=student_answer.strip(),
            learning_preference=learning_preference,
        )
    except ValueError as error:
        return Response({"error": str(error)}, status=status.HTTP_400_BAD_REQUEST)
    except RuntimeError:
        return Response(
            {"error": "Teach-back evaluation is temporarily unavailable. Please try again."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    now = timezone.now()
    session_id = str(uuid.uuid4())
    with transaction.atomic():
        session = LearningSession.objects.create(
            session_id=session_id,
            student_id=student_id.strip(),
            concept_id=concept_id.strip() or concept_title.strip()[:100],
            language=language.strip(),
            input_mode=input_mode,
            status=LearningSession.Status.COMPLETED,
            confirmed_transcript=original_question,
            tutor_response={"concept": concept_title.strip()},
            teach_back=student_answer.strip(),
            evaluation=evaluation,
            learning_summary=evaluation["personalized_feedback"],
            started_at=now,
            completed_at=now,
        )
        event = LearningEvent.objects.create(
            student_id=student_id.strip(),
            concept_id=session.concept_id,
            event_type="teach_back_evaluation",
            event_data={
                "session_id": session.session_id,
                "score": evaluation["score"],
                "grade": evaluation["grade"],
                "student_explanation": student_answer.strip(),
                "input_mode": input_mode,
                "learning_preference": learning_preference,
                "recommended_formats": evaluation["study_resources"]["recommended_formats"],
                "missing_concepts": evaluation["missing_concepts"],
            },
            session=session,
        )
        mastery, _ = StudentMastery.objects.get_or_create(
            student_id=student_id.strip(),
            concept_id=session.concept_id,
        )
        old_count = mastery.evidence_count
        mastery.mastery_score = (
            (mastery.mastery_score * old_count + evaluation["score"])
            / (old_count + 1)
        )
        mastery.evidence_count = old_count + 1
        mastery.save(update_fields=["mastery_score", "evidence_count", "last_updated"])

    return Response({
        "evaluation": evaluation,
        "study_resources": evaluation["study_resources"],
        "attempt": {
            "session_id": session.session_id,
            "input_mode": input_mode,
            "timestamp": event.timestamp,
        },
    }, status=status.HTTP_200_OK)

@api_view(["POST"])
def analyze_teach_back(request):
    concept = request.data.get("concept", "")
    student_answer = request.data.get("student_answer", "")
    original_question = request.data.get("original_question", "")
    language = request.data.get("language", "English")

    if not concept or not concept.strip():
        return Response({"error": "Concept is required."}, status=status.HTTP_400_BAD_REQUEST)

    if not student_answer or not student_answer.strip():
        return Response({"error": "Explain your understanding before submitting."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        analysis = generate_follow_up(
            concept=concept,
            student_answer=student_answer,
            original_question=original_question,
        )
        return Response({
            "success": True,
            "analysis": analysis,
            "language": language,
        }, status=status.HTTP_200_OK)
    except Exception as error:
        return Response({"success": False, "error": str(error)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def _validate_viva_student_id(value):
    if not isinstance(value, str) or not value.strip() or len(value.strip()) > 100:
        return None
    return value.strip()


def _viva_context(concept):
    module = concept.module
    syllabus = module.syllabus
    sections = [
        f"Subject: {syllabus.title}",
        f"Module: {module.title}",
        f"Topic: {concept.title}",
        module.description,
        concept.description,
        syllabus.extracted_text[:12000],
    ]
    return "\n\n".join(section.strip() for section in sections if section and section.strip())


def _viva_session_payload(session, include_report=False):
    payload = {
        "session_id": str(session.session_id),
        "student_id": session.student_id,
        "subject": session.subject_title,
        "module": session.module_title,
        "topic": session.concept_title,
        "difficulty": session.difficulty,
        "duration_minutes": session.duration_minutes,
        "status": session.status,
        "started_at": session.started_at,
        "completed_at": session.completed_at,
        "conversation": session.conversation,
    }
    if include_report:
        payload["report"] = session.report
    return payload


def _complete_viva(session):
    report = evaluate_viva(
        concept=session.concept_title,
        context=session.source_context,
        conversation=session.conversation,
    )
    session.report = report
    session.status = VivaSession.Status.COMPLETED
    session.completed_at = timezone.now()
    session.save(update_fields=["report", "status", "completed_at"])
    return report


@api_view(["GET"])
def viva_topics(request):
    subjects = []
    for syllabus in Syllabus.objects.filter(status="processed").prefetch_related(
        "modules__concepts"
    ).order_by("title"):
        modules = []
        for module in syllabus.modules.all():
            concepts = [
                {
                    "id": concept.pk,
                    "title": concept.title,
                    "description": concept.description,
                }
                for concept in module.concepts.all()
            ]
            if concepts:
                modules.append({
                    "id": module.pk,
                    "title": module.title,
                    "topics": concepts,
                })
        if modules:
            subjects.append({"id": syllabus.pk, "title": syllabus.title, "modules": modules})
    return Response({"subjects": subjects}, status=status.HTTP_200_OK)


@api_view(["POST"])
def start_viva(request):
    student_id = _validate_viva_student_id(request.data.get("student_id"))
    if not student_id:
        return Response({"error": "A valid student_id is required."}, status=status.HTTP_400_BAD_REQUEST)

    concept_id = request.data.get("concept_id")
    if isinstance(concept_id, bool):
        return Response({"error": "Select a valid topic from the uploaded syllabus."}, status=status.HTTP_400_BAD_REQUEST)
    try:
        concept = Concept.objects.select_related("module__syllabus").get(
            pk=concept_id,
            module__syllabus__status="processed",
        )
    except (Concept.DoesNotExist, TypeError, ValueError):
        return Response({"error": "Select a valid topic from the uploaded syllabus."}, status=status.HTTP_400_BAD_REQUEST)

    difficulty = request.data.get("difficulty", VivaSession.Difficulty.BEGINNER)
    if difficulty not in VivaSession.Difficulty.values:
        return Response({"error": "Difficulty must be Beginner, Intermediate, or Advanced."}, status=status.HTTP_400_BAD_REQUEST)
    duration_value = request.data.get("duration_minutes", 5)
    if isinstance(duration_value, bool):
        duration = 0
    elif isinstance(duration_value, int):
        duration = duration_value
    elif isinstance(duration_value, str) and duration_value.strip() in {"5", "10", "15", "20"}:
        duration = int(duration_value.strip())
    else:
        duration = 0
    if duration not in (5, 10, 15, 20):
        return Response({"error": "Duration must be 5, 10, 15, or 20 minutes."}, status=status.HTTP_400_BAD_REQUEST)

    context = _viva_context(concept)
    try:
        question = generate_initial_question(
            concept=concept.title,
            module=concept.module.title,
            difficulty=difficulty,
            context=context,
        )
    except RuntimeError as error:
        return Response({"error": str(error)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

    session = VivaSession.objects.create(
        student_id=student_id,
        concept=concept,
        subject_title=concept.module.syllabus.title,
        module_title=concept.module.title,
        concept_title=concept.title,
        source_context=context,
        difficulty=difficulty,
        duration_minutes=duration,
        conversation=[{"question": question, "answer": "", "evaluation": None, "difficulty": difficulty}],
    )
    return Response(_viva_session_payload(session), status=status.HTTP_201_CREATED)


@api_view(["POST"])
def viva_answer(request, session_id):
    student_id = _validate_viva_student_id(request.data.get("student_id"))
    if not student_id:
        return Response({"error": "A valid student_id is required."}, status=status.HTTP_400_BAD_REQUEST)
    session = get_object_or_404(VivaSession, session_id=session_id, student_id=student_id)
    if session.status != VivaSession.Status.IN_PROGRESS:
        return Response({"error": "This viva has already ended.", "report": session.report}, status=status.HTTP_409_CONFLICT)
    answer = request.data.get("answer")
    if not isinstance(answer, str) or not answer.strip() or len(answer) > 4000:
        return Response({"error": "Enter an answer of 1 to 4000 characters."}, status=status.HTTP_400_BAD_REQUEST)

    if timezone.now() >= session.started_at + timedelta(minutes=session.duration_minutes):
        try:
            _complete_viva(session)
        except RuntimeError as error:
            return Response({"error": str(error)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(_viva_session_payload(session, include_report=True), status=status.HTTP_200_OK)

    conversation = session.conversation
    current_turn = conversation[-1] if conversation else None
    if not current_turn or current_turn.get("answer"):
        return Response({"error": "There is no unanswered viva question."}, status=status.HTTP_409_CONFLICT)

    try:
        result = evaluate_answer_and_follow_up(
            concept=session.concept_title,
            context=session.source_context,
            difficulty=current_turn["difficulty"],
            question=current_turn["question"],
            answer=answer.strip(),
            previous_turns=conversation[:-1],
        )
    except RuntimeError as error:
        return Response({"error": str(error)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

    prior_questions = {
        re.sub(r"[^a-z0-9]+", "", turn["question"].lower())
        for turn in conversation
    }
    if re.sub(r"[^a-z0-9]+", "", result["next_question"].lower()) in prior_questions:
        return Response({"error": "The examiner generated a repeated question. Please submit your answer again."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

    current_turn["answer"] = answer.strip()
    current_turn["evaluation"] = {
        key: result[key]
        for key in ("answer_score", "feedback", "strengths", "gaps", "misconceptions")
    }
    next_difficulty = adapt_difficulty(current_turn["difficulty"], result["answer_score"])
    if len(conversation) >= 40:
        session.conversation = conversation
        session.difficulty = next_difficulty
        session.save(update_fields=["conversation", "difficulty"])
        try:
            _complete_viva(session)
        except RuntimeError as error:
            return Response({"error": str(error)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(_viva_session_payload(session, include_report=True), status=status.HTTP_200_OK)

    conversation.append({
        "question": result["next_question"],
        "answer": "",
        "evaluation": None,
        "difficulty": next_difficulty,
    })
    session.conversation = conversation
    session.difficulty = next_difficulty
    session.save(update_fields=["conversation", "difficulty"])
    return Response({
        "conversation": session.conversation,
        "next_question": result["next_question"],
        "evaluation": current_turn["evaluation"],
        "difficulty": next_difficulty,
    }, status=status.HTTP_200_OK)


@api_view(["POST"])
def end_viva(request, session_id):
    student_id = _validate_viva_student_id(request.data.get("student_id"))
    if not student_id:
        return Response({"error": "A valid student_id is required."}, status=status.HTTP_400_BAD_REQUEST)
    session = get_object_or_404(VivaSession, session_id=session_id, student_id=student_id)
    if session.status == VivaSession.Status.COMPLETED:
        return Response(_viva_session_payload(session, include_report=True), status=status.HTTP_200_OK)
    try:
        _complete_viva(session)
    except RuntimeError as error:
        return Response({"error": str(error)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
    return Response(_viva_session_payload(session, include_report=True), status=status.HTTP_200_OK)


@api_view(["GET"])
def viva_history(request):
    student_id = _validate_viva_student_id(request.query_params.get("student_id"))
    if not student_id:
        return Response({"error": "A valid student_id is required."}, status=status.HTTP_400_BAD_REQUEST)
    sessions = VivaSession.objects.filter(
        student_id=student_id,
        status=VivaSession.Status.COMPLETED,
    )[:50]
    return Response({
        "sessions": [
            {
                "session_id": str(session.session_id),
                "subject": session.subject_title,
                "module": session.module_title,
                "topic": session.concept_title,
                "score": session.report.get("score"),
                "grade": session.report.get("grade"),
                "completed_at": session.completed_at,
            }
            for session in sessions
        ]
    }, status=status.HTTP_200_OK)


@api_view(["GET"])
def viva_report(request, session_id):
    student_id = _validate_viva_student_id(request.query_params.get("student_id"))
    if not student_id:
        return Response({"error": "A valid student_id is required."}, status=status.HTTP_400_BAD_REQUEST)
    session = get_object_or_404(
        VivaSession,
        session_id=session_id,
        student_id=student_id,
        status=VivaSession.Status.COMPLETED,
    )
    return Response(_viva_session_payload(session, include_report=True), status=status.HTTP_200_OK)