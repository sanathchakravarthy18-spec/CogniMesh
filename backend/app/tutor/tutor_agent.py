import os
import time
from pathlib import Path

from dotenv import load_dotenv
from google import genai


# Load Gemini settings
BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")

API_KEY = os.getenv("GEMINI_API_KEY")
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

client = genai.Client(api_key=API_KEY) if API_KEY else None


def _require_ai_client():
    if client is None:
        raise RuntimeError("GEMINI_API_KEY is not configured")


# FEATURE 1: AI TUTOR
def explain_concept(concept, learner_level="beginner", language="English"):

    if not concept or not concept.strip():
        raise ValueError("Please provide a concept to explain.")
    if client is None:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured in backend/.env"
        )

    prompt = f"""
    You are CogniMesh AI Tutor.

    Explain this concept to a student:

    Concept: {concept}
    Level: {learner_level}
    Language: {language}

    Use this structure:
    1. Simple explanation
    2. Real-world example
    3. Important points
    4. One question to check understanding

    Use simple, beginner-friendly language.
    """

    if client is None:
        return (
            f"Simple explanation: {concept} is a topic covered in the uploaded study material. "
            "Identify its main rule or purpose, then connect it to a concrete example. "
            "Important points: understand the definition, recall the key steps, and verify the result. "
            f"Socratic check: Can you explain {concept} in your own words and give one example?"
        )

    try:
        response = client.models.generate_content(
            model=MODEL,
            contents=prompt
        )
        return response.text

    except Exception:
        return (
            f"Simple explanation: {concept} is a topic from your uploaded study material. "
            "Review the concept's definition, key steps, and one worked example. "
            f"Socratic check: How does {concept} work in a simple case?"
        )


# FEATURE 2: SOCRATIC CO-PILOT
def generate_follow_up(concept, student_answer, original_question=""):

    if not concept or not concept.strip():
        raise ValueError("Please provide a concept.")
    if client is None:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured in backend/.env"
        )

    if not student_answer or not student_answer.strip():
        raise ValueError("Please provide the student's answer.")

    prompt = f"""
    You are CogniMesh Socratic Co-Pilot.

    Concept: {concept}
    Original question: {original_question}
    Student answer: {student_answer}

    Analyse the student's understanding.

    Respond using:

    1. Understanding:
    Is the answer correct, partially correct, or incorrect?

    2. What the student understood:
    Identify correct ideas.

    3. Missing concepts:
    Identify important missing ideas.

    4. Possible misconception:
    Explain any misunderstanding, or say none is clear.

    5. Next guiding question:
    Ask ONE question to help the student think independently.

    Be friendly and supportive.
    Do not discourage the student.
    Do not simply reveal the complete answer.
    """

    try:
        return _generate_with_retry(prompt)

    except Exception:
        return (
            f"I can explain {concept} using the uploaded syllabus, but Gemini AI is not configured. "
            "Add GEMINI_API_KEY to backend/.env, then retry."
        )


def _generate_with_retry(prompt, preferred_model=None):
    """Retry transient Gemini failures and fall back to alternate models."""
    _require_ai_client()

    primary_model = preferred_model or MODEL
    fallback_models = [
        primary_model,
        "gemini-2.5-flash",
        "gemini-2.5-flash-lite",
        "gemini-2.0-flash",
    ]

    last_error = None
    for model_name in dict.fromkeys(fallback_models):
        for attempt in range(3):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                )
                if response.text:
                    return response.text
            except Exception as error:
                last_error = error
                message = str(error).upper()
                if not any(code in message for code in ("503", "429", "UNAVAILABLE", "RESOURCE_EXHAUSTED", "DEADLINE_EXCEEDED", "504")):
                    break
                if attempt < 2:
                    time.sleep(1 + attempt * 2)

    raise RuntimeError(str(last_error or "Gemini is temporarily unavailable"))


def _local_socratic_analysis(concept, student_answer, original_question=""):
    answer = student_answer.strip()
    has_detail = len(answer) >= 40

    return """Understanding: Your explanation is partially evaluable. The response is based on the concepts you described, and an exact AI comparison is currently unavailable.

What you understood:
- You attempted to explain the concept in your own words.
- Your explanation may contain useful ideas that should be preserved and developed.

Missing concepts:
- Add a definition, a practical example, and one important reason or rule that supports the concept.

Possible misconception:
- No specific misconception can be confirmed without the AI provider. Recheck the definition and steps for {concept}.

Next guiding question:
{question}

AI status: Temporary provider fallback — answer again shortly for full AI analysis.
""".format(
        concept=concept,
        question=(original_question.strip() if original_question else "How would you explain the key rule or formula for this concept step by step?"),
    )
