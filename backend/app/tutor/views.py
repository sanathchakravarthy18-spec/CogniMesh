
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from app.tutor.tutor_agent import generate_follow_up
from app.tutor.voice_learning_agent import process_voice_question
from app.tutor.assessment_engine import (
    generate_questions,
    evaluate_answer,
    evaluate_teach_back,
)
from intelligence.models import LearningEvent
from intelligence.adaptive_learning import (
    get_generation_context,
    get_assessment_progress,
    normalize_difficulty,
    record_assessment_attempt,
    validate_student_id,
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

    concept = request.data.get("concept")
    if not isinstance(concept, str) or not concept.strip():
        return Response(
            {"error": "Concept is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    concept = concept.strip()
    concept_id = request.data.get("concept_id", concept)
    if (
        not isinstance(concept_id, str)
        or not concept_id.strip()
        or len(concept_id.strip()) > 100
    ):
        return Response(
            {"error": "A valid concept ID is required."},
            status=status.HTTP_400_BAD_REQUEST
        )
    concept_id = concept_id.strip()

    learner_level = request.data.get("learner_level", "beginner")
    if not isinstance(learner_level, str) or not learner_level.strip():
        return Response(
            {"error": "A valid learner level is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    concept_title = request.data.get("concept_title", concept)
    concept_description = request.data.get("concept_description", "")
    if not isinstance(concept_title, str) or not isinstance(
        concept_description,
        str,
    ):
        return Response(
            {"error": "Concept details must be text."},
            status=status.HTTP_400_BAD_REQUEST
        )

    prerequisite_concepts = request.data.get("prerequisite_concepts", [])
    if not isinstance(prerequisite_concepts, list) or not all(
        isinstance(item, str) for item in prerequisite_concepts
    ):
        return Response(
            {"error": "Prerequisite concepts must be a list of strings."},
            status=status.HTTP_400_BAD_REQUEST
        )
    prerequisite_concepts = [
        item.strip() for item in prerequisite_concepts if item.strip()
    ][:12]

    requested_difficulty = request.data.get("difficulty", "easy")
    num_questions = request.data.get("num_questions", 5)

    if isinstance(num_questions, bool) or not (
        isinstance(num_questions, int)
        or (
            isinstance(num_questions, str)
            and num_questions.isdigit()
        )
    ):
        return Response(
            {"error": "Number of questions must be an integer."},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        num_questions = int(num_questions)
        requested_difficulty = normalize_difficulty(requested_difficulty)
        student_id = request.data.get("student_id")
        progress = None
        previous_performance = None
        difficulty = requested_difficulty

        if student_id is not None:
            student_id = validate_student_id(student_id)
            progress, previous_performance = get_generation_context(
                student_id,
                concept_id,
            )
            difficulty = progress["selected_concept"]["current_difficulty"]

        result = generate_questions(
            concept=concept,
            learner_level=learner_level,
            difficulty=difficulty,
            num_questions=num_questions,
            concept_description=concept_description,
            prerequisite_concepts=prerequisite_concepts,
            previous_performance=previous_performance,
        )

        for index, question in enumerate(result["questions"], start=1):
            question["question_id"] = (
                f"{concept_id}-Q{question.get('question_number', index)}"
            )
            question["concept_id"] = concept_id
            question["concept_title"] = concept_title
            question["difficulty"] = difficulty
            question["prerequisite_concepts"] = prerequisite_concepts

        return Response(
            {
                **result,
                "concept_id": concept_id,
                "concept_title": concept_title,
                "current_difficulty": difficulty,
                "progress": progress,
                "recommendation": (
                    progress["selected_concept"]["recommendation"]
                    if progress
                    else None
                ),
            },
            status=status.HTTP_200_OK
        )

    except (ValueError, TypeError) as error:
        return Response(
            {"error": str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )

    except RuntimeError as error:
        return Response(
            {"error": str(error)},
            status=status.HTTP_503_SERVICE_UNAVAILABLE
        )

    except Exception:
        return Response(
            {"error": "Assessment generation failed. Please try again."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(["POST"])
def evaluate_assessment(request):
    """
    Evaluate a student's answer and detect misconceptions.
    """

    question = request.data.get("question")
    student_answer = request.data.get("student_answer")
    learner_level = request.data.get("learner_level", "beginner")
    student_id = request.data.get("student_id")
    concept_id = request.data.get("concept_id")

    if not question or not isinstance(question, dict):
        return Response(
            {"error": "A valid question object is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not isinstance(student_answer, str) or not student_answer.strip():
        return Response(
            {"error": "Student answer is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        result = evaluate_answer(
            question=question,
            student_answer=student_answer,
            learner_level=learner_level
        )

        if student_id is not None:
            student_id = validate_student_id(student_id)
            concept_id = concept_id or question.get("concept_id")
            concept_id = concept_id or question.get("concept_tested")
            if not isinstance(concept_id, str) or not concept_id.strip():
                return Response(
                    {"error": "A concept ID is required for adaptive history."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            adaptive_result = record_assessment_attempt(
                student_id=student_id,
                concept_id=concept_id,
                question=question,
                student_answer=student_answer,
                evaluation=result,
                prerequisite_concepts=question.get(
                    "prerequisite_concepts",
                    [],
                ),
            )
            result["next_difficulty"] = adaptive_result["next_difficulty"]
            result["recommendation"] = adaptive_result["recommendation"]
            result["progress"] = adaptive_result["progress"]

        return Response(result, status=status.HTTP_200_OK)

    except RuntimeError as error:
        return Response(
            {"error": str(error)},
            status=status.HTTP_503_SERVICE_UNAVAILABLE
        )

    except (ValueError, TypeError) as error:
        return Response(
            {"error": str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )

    except Exception:
        return Response(
            {"error": "Assessment evaluation failed. Please try again."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(["POST"])
def voice_learning(request):
    """
    Process a student's voice or text question.
    """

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
def socratic_follow_up(request):
    """
    Evaluate a Teach-Back or generate a Socratic guiding question.
    """

    if request.data.get("evaluation_mode") == "teach_back":
        student_id = request.data.get("student_id")
        concept_id = request.data.get("concept_id")
        concept = request.data.get("concept")
        reference_explanation = request.data.get("reference_explanation")
        student_answer = request.data.get("student_answer")
        input_mode = request.data.get("input_mode", "text")
        learner_level = request.data.get("learner_level", "beginner")
        language = request.data.get("language", "English")

        if not isinstance(concept_id, str) or not concept_id.strip():
            return Response(
                {"error": "A concept ID is required."},
                status=status.HTTP_400_BAD_REQUEST
            )
        if len(concept_id.strip()) > 100:
            return Response(
                {"error": "Concept ID must be 100 characters or fewer."},
                status=status.HTTP_400_BAD_REQUEST
            )
        if not isinstance(concept, str) or not concept.strip():
            return Response(
                {"error": "A concept is required."},
                status=status.HTTP_400_BAD_REQUEST
            )
        if (
            not isinstance(reference_explanation, str)
            or not reference_explanation.strip()
        ):
            return Response(
                {"error": "A reference explanation is required."},
                status=status.HTTP_400_BAD_REQUEST
            )
        if not isinstance(student_answer, str) or not student_answer.strip():
            return Response(
                {"error": "Please explain the concept before submitting."},
                status=status.HTTP_400_BAD_REQUEST
            )
        if not isinstance(input_mode, str) or input_mode not in {
            "text",
            "voice_transcript",
        }:
            return Response(
                {"error": "Input mode must be text or voice_transcript."},
                status=status.HTTP_400_BAD_REQUEST
            )
        if (
            not isinstance(learner_level, str)
            or not learner_level.strip()
            or len(learner_level) > 50
        ):
            return Response(
                {"error": "A valid learner level is required."},
                status=status.HTTP_400_BAD_REQUEST
            )
        if (
            not isinstance(language, str)
            or not language.strip()
            or len(language) > 50
        ):
            return Response(
                {"error": "A valid language is required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            student_id = validate_student_id(student_id)
            evaluation = evaluate_teach_back(
                concept=concept,
                reference_explanation=reference_explanation,
                student_explanation=student_answer,
                learner_level=learner_level,
                language=language,
            )
            event = LearningEvent.objects.create(
                student_id=student_id,
                concept_id=concept_id.strip(),
                event_type="teach_back_evaluation",
                event_data={
                    "input_mode": input_mode,
                    "student_explanation": student_answer.strip(),
                    "reference_explanation": reference_explanation.strip(),
                    "score": evaluation["score"],
                    "understanding_level": evaluation["understanding_level"],
                    "evaluation": evaluation,
                },
            )
            return Response(
                {
                    "success": True,
                    "evaluation": evaluation,
                    "attempt": {
                        "concept_id": event.concept_id,
                        "score": evaluation["score"],
                        "input_mode": input_mode,
                        "timestamp": event.timestamp,
                    },
                    "analysis": evaluation["personalized_feedback"],
                },
                status=status.HTTP_200_OK
            )
        except (ValueError, TypeError) as error:
            return Response(
                {"error": str(error)},
                status=status.HTTP_400_BAD_REQUEST
            )
        except RuntimeError as error:
            return Response(
                {"error": str(error)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )
        except Exception:
            return Response(
                {"error": "Teach-back evaluation could not be saved."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    concept = request.data.get("concept", "")
    student_answer = request.data.get("student_answer", "")
    original_question = request.data.get("original_question", "")

    try:
        result = generate_follow_up(
            concept=concept,
            student_answer=student_answer,
            original_question=original_question
        )

        return Response(
            {
                "success": True,
                "analysis": result
            },
            status=status.HTTP_200_OK
        )

    except ValueError as error:
        return Response(
            {"success": False, "error": str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )

    except RuntimeError:
        return Response(
            {
                "success": False,
                "error": "Socratic Co-Pilot is temporarily unavailable.",
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE
        )

    except Exception:
        return Response(
            {
                "success": False,
                "error": "Socratic Co-Pilot request failed.",
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
