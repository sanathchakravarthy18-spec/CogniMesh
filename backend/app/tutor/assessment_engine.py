
import json
import re

from app.tutor.tutor_agent import client, MODEL


# --------------------------------------------------
# HELPER: PARSE GEMINI JSON RESPONSE
# --------------------------------------------------

def _parse_json_response(response_text):
    """Convert Gemini's JSON response into a Python dictionary."""

    if not response_text:
        raise ValueError("AI returned an empty response.")

    cleaned_text = response_text.strip()

    # Remove Markdown code fences if Gemini adds them.
    cleaned_text = re.sub(
        r"^```(?:json)?\s*",
        "",
        cleaned_text,
        flags=re.IGNORECASE
    )

    cleaned_text = re.sub(
        r"\s*```$",
        "",
        cleaned_text
    )

    try:
        return json.loads(cleaned_text)

    except json.JSONDecodeError as error:
        raise ValueError(
            f"AI returned invalid JSON: {error}"
        ) from error


# --------------------------------------------------
# FEATURE 3: AI ASSESSMENT GENERATOR
# --------------------------------------------------

def generate_questions(
    concept,
    learner_level="beginner",
    difficulty="easy",
    num_questions=5,
    language="English"
):
    """Generate adaptive assessment questions using Gemini."""

    if not concept or not concept.strip():
        raise ValueError("Please provide a concept.")

    if not isinstance(num_questions, int) or not 1 <= num_questions <= 10:
        raise ValueError("Number of questions must be between 1 and 10.")

    allowed_difficulties = ["easy", "medium", "hard"]

    if difficulty.lower() not in allowed_difficulties:
        raise ValueError("Difficulty must be easy, medium, or hard.")

    prompt = f"""
    You are CogniMesh's AI Assessment Generator.

    Generate exactly {num_questions} assessment questions.

    Concept: {concept}
    Learner level: {learner_level}
    Difficulty: {difficulty}
    Language: {language}

    Requirements:
    1. Questions must test conceptual understanding.
    2. Use simple language suitable for the learner.
    3. Avoid repeated questions.
    4. Include four options for every MCQ.
    5. Include the correct answer.
    6. Include a short explanation.
    7. Assign marks to every question.
    8. Keep questions relevant to the given concept.

    Return ONLY valid JSON in this structure:

    {{
        "concept": "{concept}",
        "difficulty": "{difficulty}",
        "questions": [
            {{
                "question_number": 1,
                "question": "Question text",
                "question_type": "MCQ",
                "options": {{
                    "A": "Option A",
                    "B": "Option B",
                    "C": "Option C",
                    "D": "Option D"
                }},
                "correct_answer": "Correct option and answer",
                "explanation": "Explanation",
                "marks": 2,
                "concept_tested": "{concept}"
            }}
        ]
    }}

    Generate exactly {num_questions} questions.
    Do not include Markdown outside JSON.
    """

    try:
        response = client.models.generate_content(
            model=MODEL,
            contents=prompt
        )

        result = _parse_json_response(response.text)

        questions = result.get("questions")

        if not isinstance(questions, list):
            raise ValueError("AI did not return a valid question list.")

        if len(questions) != num_questions:
            raise ValueError(
                f"Expected {num_questions} questions, "
                f"but received {len(questions)}."
            )

        for index, question in enumerate(questions, start=1):

            if not isinstance(question, dict):
                raise ValueError("Invalid question format.")

            required_fields = [
                "question",
                "correct_answer",
                "explanation",
                "marks"
            ]

            for field in required_fields:
                if field not in question:
                    raise ValueError(
                        f"Question {index} is missing {field}."
                    )

            question["difficulty"] = difficulty.lower()

        result["concept"] = concept
        result["difficulty"] = difficulty.lower()

        return result

    except Exception as error:
        raise RuntimeError(
            f"Assessment generation failed: {error}"
        ) from error


# --------------------------------------------------
# FEATURE 4: AI ANSWER EVALUATOR
# --------------------------------------------------

def evaluate_answer(
    question,
    student_answer,
    learner_level="beginner",
    language="English"
):
    """Evaluate a student's answer using Gemini."""

    if not isinstance(question, dict):
        raise ValueError("Please provide a valid question.")

    if not isinstance(student_answer, str) or not student_answer.strip():
        raise ValueError("Please provide the student's answer.")

    question_text = question.get("question", "")
    correct_answer = question.get("correct_answer", "")
    explanation = question.get("explanation", "")
    max_marks = question.get("marks", 2)

    if not question_text or not correct_answer:
        raise ValueError("Question or correct answer is missing.")

    if (
        isinstance(max_marks, bool)
        or not isinstance(max_marks, (int, float))
        or max_marks <= 0
    ):
        raise ValueError("Question marks must be a positive number.")

    prompt = f"""
    You are CogniMesh's AI Assessment Evaluator.

    Evaluate the student's answer fairly.

    Question: {question_text}
    Expected answer: {correct_answer}
    Reference explanation: {explanation}
    Maximum marks: {max_marks}
    Student answer: {student_answer}
    Learner level: {learner_level}
    Language: {language}

    Evaluation rules:
    1. Judge meaning and understanding, not just exact wording.
    2. Award partial marks when appropriate.
    3. Do not award marks for an incorrect answer.
    4. Identify missing concepts.
    5. Never invent mistakes without evidence.
    6. Give supportive, beginner-friendly feedback.
    7. Award marks only within the maximum marks.

    Return ONLY valid JSON:

    {{
        "status": "correct, partially_correct, or incorrect",
        "marks_awarded": 0,
        "max_marks": {max_marks},
        "feedback": "Feedback for the student",
        "what_was_correct": "Correct ideas in the answer",
        "what_was_missing": "Missing or incorrect ideas",
        "misconception": "Identified misconception or none",
        "improvement_tip": "One practical improvement tip"
    }}

    Do not include Markdown outside the JSON.
    """

    try:
        response = client.models.generate_content(
            model=MODEL,
            contents=prompt
        )

        evaluation = _parse_json_response(response.text)

        marks = evaluation.get("marks_awarded")

        if (
            isinstance(marks, bool)
            or not isinstance(marks, (int, float))
        ):
            raise ValueError("AI returned invalid marks.")

        if not 0 <= marks <= max_marks:
            raise ValueError("AI returned marks outside the allowed range.")

        percentage = (marks / max_marks) * 100

        current_difficulty = question.get(
            "difficulty", "easy"
        ).lower()

        if percentage >= 80:
            next_difficulty = {
                "easy": "medium",
                "medium": "hard",
                "hard": "hard"
            }.get(current_difficulty, "medium")

        elif percentage < 40:
            next_difficulty = {
                "hard": "medium",
                "medium": "easy",
                "easy": "easy"
            }.get(current_difficulty, "easy")

        else:
            next_difficulty = current_difficulty

        evaluation["max_marks"] = max_marks
        evaluation["next_difficulty"] = next_difficulty
        evaluation["score_percentage"] = round(percentage, 2)

        return evaluation

    except Exception as error:
        raise RuntimeError(
            f"Assessment evaluation failed: {error}"
        ) from error
