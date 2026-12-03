
import json
import re

from app.tutor.tutor_agent import client, MODEL
from app.tutor.misconception_detector import (
    build_no_misconception_analysis,
    detect_misconception,
)


# --------------------------------------------------
# HELPER: PARSE GEMINI JSON RESPONSE
# --------------------------------------------------

def _parse_json_response(response_text):
    """Convert Gemini's JSON response into a Python dictionary."""

    if not response_text:
        raise ValueError("AI returned an empty response.")

    cleaned_text = response_text.strip()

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
        result = json.loads(cleaned_text)

        if not isinstance(result, dict):
            raise ValueError("AI response must be a JSON object.")

        return result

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
    language="English",
    concept_description="",
    prerequisite_concepts=None,
    previous_performance=None,
):
    """Generate adaptive assessment questions using Gemini."""

    if not isinstance(concept, str) or not concept.strip():
        raise ValueError("Please provide a concept.")

    if (
        isinstance(num_questions, bool)
        or not isinstance(num_questions, int)
        or not 1 <= num_questions <= 10
    ):
        raise ValueError(
            "Number of questions must be between 1 and 10."
        )

    difficulty = difficulty.lower()

    allowed_difficulties = ["easy", "medium", "hard"]

    if difficulty not in allowed_difficulties:
        raise ValueError(
            "Difficulty must be easy, medium, or hard."
        )

    previous_performance = previous_performance or {}
    prerequisite_concepts = prerequisite_concepts or []

    prompt = f"""
    You are CogniMesh's AI Assessment Generator.

    Generate exactly {num_questions} assessment questions.

    Concept: {concept}
    Concept description: {concept_description or "Not provided"}
    Prerequisite concepts: {json.dumps(prerequisite_concepts, ensure_ascii=False)}
    Learner level: {learner_level}
    Difficulty: {difficulty}
    Language: {language}
    Previous performance: {json.dumps(previous_performance, ensure_ascii=False)}

    Requirements:
    1. Questions must test conceptual understanding.
    2. Use simple language suitable for the learner.
    3. Avoid repeated questions.
    4. Include four options for every MCQ.
    5. Include the correct answer.
    6. Include a short explanation.
    7. Assign marks to every question.
    8. Keep questions relevant to the given concept.

    Return ONLY valid JSON:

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
            raise ValueError(
                "AI did not return a valid question list."
            )

        if len(questions) != num_questions:
            raise ValueError(
                f"Expected {num_questions} questions, "
                f"but received {len(questions)}."
            )

        for index, question in enumerate(questions, start=1):

            if not isinstance(question, dict):
                raise ValueError(
                    f"Question {index} has an invalid format."
                )

            for field in ("question", "correct_answer", "explanation"):
                if (
                    not isinstance(question.get(field), str)
                    or not question[field].strip()
                ):
                    raise ValueError(
                        f"Question {index} is missing valid {field} text."
                    )

            options = question.get("options")
            if (
                not isinstance(options, dict)
                or set(options) != {"A", "B", "C", "D"}
                or not all(
                    isinstance(option, str) and option.strip()
                    for option in options.values()
                )
            ):
                raise ValueError(
                    f"Question {index} must have four valid MCQ options."
                )

            question_marks = question["marks"]

            if (
                isinstance(question_marks, bool)
                or not isinstance(question_marks, (int, float))
                or question_marks <= 0
            ):
                raise ValueError(
                    f"Question {index} has invalid marks."
                )

            question["difficulty"] = difficulty
            question.setdefault("concept_tested", concept)

        result["concept"] = concept
        result["difficulty"] = difficulty

        return result

    except Exception as error:
        raise RuntimeError(
            "Assessment question generation is temporarily unavailable. "
            "Please try again."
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
        raise ValueError(
            "Please provide a valid question."
        )

    if (
        not isinstance(student_answer, str)
        or not student_answer.strip()
    ):
        raise ValueError(
            "Please provide the student's answer."
        )

    question_text = question.get("question", "")
    correct_answer = question.get("correct_answer", "")
    explanation = question.get("explanation", "")
    max_marks = question.get("marks", 2)

    if not question_text or not correct_answer:
        raise ValueError(
            "Question or correct answer is missing."
        )

    if (
        isinstance(max_marks, bool)
        or not isinstance(max_marks, (int, float))
        or max_marks <= 0
    ):
        raise ValueError(
            "Question marks must be a positive number."
        )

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

    Do not include Markdown outside JSON.
    """

    try:
        response = client.models.generate_content(
            model=MODEL,
            contents=prompt
        )

        try:
            evaluation = _parse_json_response(response.text)
        except ValueError as error:
            raise RuntimeError(
                "The AI returned an invalid assessment response. Please try again."
            ) from error

        if evaluation.get("status") not in [
            "correct",
            "partially_correct",
            "incorrect",
        ]:
            raise RuntimeError("The AI returned an invalid answer status.")

        marks = evaluation.get("marks_awarded")

        if (
            isinstance(marks, bool)
            or not isinstance(marks, (int, float))
        ):
            raise RuntimeError(
                "The AI returned invalid marks. Please try again."
            )

        if not 0 <= marks <= max_marks:
            raise RuntimeError(
                "The AI returned marks outside the allowed range."
            )

        percentage = (marks / max_marks) * 100

        # ------------------------------------------
        # ADAPTIVE DIFFICULTY ENGINE
        # ------------------------------------------

        current_difficulty = question.get("difficulty", "easy")
        if not isinstance(current_difficulty, str):
            current_difficulty = "easy"
        current_difficulty = current_difficulty.lower()

        if current_difficulty not in ["easy", "medium", "hard"]:
            current_difficulty = "easy"

        if percentage >= 80:

            next_difficulty = {
                "easy": "medium",
                "medium": "hard",
                "hard": "hard"
            }[current_difficulty]

        elif percentage < 40:

            next_difficulty = {
                "hard": "medium",
                "medium": "easy",
                "easy": "easy"
            }[current_difficulty]

        else:
            next_difficulty = current_difficulty

        evaluation["max_marks"] = max_marks
        evaluation["next_difficulty"] = next_difficulty
        evaluation["score_percentage"] = round(
            percentage, 2
        )

        # ------------------------------------------
        # AUTOMATIC MISCONCEPTION DETECTION
        # ------------------------------------------

        if evaluation["status"] in [
            "incorrect",
            "partially_correct"
        ]:
            evaluation["misconception_analysis"] = detect_misconception(
                concept=question.get("concept_tested", question_text),
                question=question_text,
                correct_answer=correct_answer,
                student_answer=student_answer,
                evaluation_feedback=evaluation.get("feedback", ""),
            )
        else:
            evaluation["misconception_analysis"] = (
                build_no_misconception_analysis(
                    correct_mental_model=explanation,
                )
            )

        return evaluation

    except (ValueError, TypeError):
        raise
    except Exception as error:
        raise RuntimeError(
            "Assessment evaluation is temporarily unavailable. Please try again."
        ) from error
