import json

from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from app.tutor.voice_learning_agent import process_voice_question
from app.tutor.assessment_engine import (
    generate_questions,
    evaluate_answer,
)
from app.tutor.tutor_agent import generate_follow_up
from app.syllabus.models import Syllabus


@api_view(["POST"])
def generate_assessment(request):
    """
    Generate assessment questions using the AI Assessment Engine.
    """

    concept = request.data.get("concept")
    learner_level = request.data.get("learner_level", "beginner")
    difficulty = request.data.get("difficulty", "easy")
    num_questions = request.data.get("num_questions", 5)

    if not concept:
        return Response(
            {"error": "Concept is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        num_questions = int(num_questions)

        # Load the latest uploaded syllabus text as source context.
        syllabus = Syllabus.objects.order_by("-created_at").first()
        source_context = syllabus.extracted_text[:12000] if syllabus else ""

        result = generate_questions(
            concept=concept,
            learner_level=learner_level,
            difficulty=difficulty,
            num_questions=num_questions,
            context=source_context
        )

        return Response(result, status=status.HTTP_200_OK)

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

    question = request.data.get("question")
    student_answer = request.data.get("student_answer")
    learner_level = request.data.get("learner_level", "beginner")

    if not question or not isinstance(question, dict):
        return Response(
            {"error": "A valid question object is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not student_answer:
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

        return Response(result, status=status.HTTP_200_OK)

    except ValueError as error:
        return Response(
            {"error": str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )

    except Exception as error:
        return Response(
            {"error": f"Assessment evaluation failed: {error}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

@api_view(["POST"])
def voice_learning(request):
    transcript = request.data.get("transcript", "")
    learner_level = request.data.get("learner_level", "beginner")
    language = request.data.get("language", "English")

    try:
        result = process_voice_question(
            transcript=transcript,
            learner_level=learner_level,
            language=language
        )
        return Response(result, status=status.HTTP_200_OK)

    except ValueError as error:
        return Response(
            {"success": False, "error": str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )

    except Exception as error:
        return Response(
            {"success": False, "error": str(error)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

@api_view(["POST"])
def socratic_teach_back(request):
    """
    Socratic Teach-Back: Analyze the student's explanation against the original question.
    """

    question = request.data.get("question")
    student_explanation = request.data.get("student_explanation")
    learner_level = request.data.get("learner_level", "beginner")

    if not question or not isinstance(question, dict):
        return Response(
            {"error": "A valid question object is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not student_explanation:
        return Response(
            {"error": "Student explanation is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        # Generate follow-up questions or prompts based on the student's explanation
        result = generate_follow_up(
            question=question,
            student_explanation=student_explanation,
            learner_level=learner_level
        )

        return Response(result, status=status.HTTP_200_OK)

    except ValueError as error:
        return Response(
            {"error": str(error)},
            status=status.HTTP_400_BAD_REQUEST
        )

    except Exception as error:
        return Response(
            {"error": f"Socratic teach-back analysis failed: {error}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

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