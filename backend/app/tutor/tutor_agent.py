
import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai


# Load Gemini settings
BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")

API_KEY = os.getenv("GEMINI_API_KEY")
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

if not API_KEY:
    client = None
else:
    client = genai.Client(api_key=API_KEY)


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

    try:
        response = client.models.generate_content(
            model=MODEL,
            contents=prompt
        )
        return response.text

    except Exception as error:
        raise RuntimeError(f"AI Tutor failed: {error}") from error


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
        response = client.models.generate_content(
            model=MODEL,
            contents=prompt
        )
        return response.text

    except Exception as error:
        raise RuntimeError(
            f"Socratic Co-Pilot failed: {error}"
        ) from error
