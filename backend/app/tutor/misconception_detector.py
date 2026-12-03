
from app.tutor.tutor_agent import client, MODEL


def detect_misconception(
    concept,
    student_answer,
    question="",
    correct_answer="",
    evaluation_feedback=""
):
    """
    Detect misconceptions using the student's answer
    and assessment evaluation context.
    """

    if not isinstance(concept, str) or not concept.strip():
        raise ValueError("Please provide a concept.")

    if not isinstance(student_answer, str) or not student_answer.strip():
        raise ValueError("Please provide the student's answer.")

    prompt = f"""
    You are CogniMesh's Misconception Detection Engine.

    Concept: {concept}

    Question: {question}

    Expected answer: {correct_answer}

    Student's answer: {student_answer}

    Assessment evaluator feedback: {evaluation_feedback}

    Analyse the student's understanding.

    Return your analysis using these sections:

    1. Misconception detected:
    Identify the incorrect belief, if any.

    2. Evidence:
    Identify the exact part of the answer that suggests it.

    3. Why the student may be confused:
    Explain the possible reason.

    4. Correct mental model:
    Explain the correct understanding simply.

    5. Recommended correction:
    Suggest a short learning activity.

    6. Prerequisite concepts:
    Identify what the student should learn first.

    If the answer is correct, clearly state that
    no misconception was detected.

    Never invent a misconception without evidence.
    Be supportive and beginner-friendly.
    """

    try:
        response = client.models.generate_content(
            model=MODEL,
            contents=prompt
        )

        return response.text

    except Exception as error:
        raise RuntimeError(
            f"Misconception detection failed: {error}"
        ) from error
