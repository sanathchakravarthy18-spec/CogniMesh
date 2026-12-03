import json
import re

from app.tutor.tutor_agent import client, MODEL
from app.tutor.misconception_detector import detect_misconception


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
    context="",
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

    prompt = f"""
    You are CogniMesh's AI Assessment Generator.

    Generate exactly {num_questions} assessment questions.

    Concept: {concept}
    Learner level: {learner_level}
    Difficulty: {difficulty}
    Language: {language}
    Context: {context}

    Requirements:
    1. Questions must test conceptual understanding.
    2. Use simple language suitable for the learner.
    3. Avoid repeated questions.
    4. Include four options for every MCQ.
    5. Include the correct answer.
    6. Include a short explanation.
    7. Assign marks to every question.
    8. Keep questions relevant to the given concept.
    9. Use a different correct option letter for each question whenever possible.
    10. Set correct_answer exactly to the matching option key and answer text, for example "C. The index starts at zero".
    11. Do not repeat a question, wording, scenario, or answer across the set.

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

            question_marks = question["marks"]

            if (
                isinstance(question_marks, bool)
                or not isinstance(question_marks, (int, float))
                or question_marks <= 0
            ):
                raise ValueError(
                    f"Question {index} has invalid marks."
                )

            question_text = re.sub(r"\s+", " ", str(question["question"])).strip()
            if len(question_text) < 8:
                raise ValueError(f"Question {index} is too short or invalid.")

            options = question.get("options")
            if not isinstance(options, dict) or len(options) != 4:
                raise ValueError(f"Question {index} must contain exactly four options.")

            if len({re.sub(r"\W+", " ", str(value).lower()).strip() for value in options.values()}) != 4:
                raise ValueError(f"Question {index} contains duplicate options.")

            question["question"] = question_text
            question["difficulty"] = difficulty
            question.setdefault("concept_tested", concept)

        normalized_questions = []
        seen_questions = set()
        for question in questions:
            normalized = re.sub(r"[^a0-9]+", "", question["question"].lower())
            if normalized in seen_questions:
                continue
            seen_questions.add(normalized)
            normalized_questions.append(question)

        if len(normalized_questions) != num_questions:
            raise ValueError("AI generated duplicate questions. Please generate again.")

        result["questions"] = normalized_questions
        result["concept"] = concept
        result["difficulty"] = difficulty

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

        evaluation = _parse_json_response(response.text)

        marks = evaluation.get("marks_awarded")

        if (
            isinstance(marks, bool)
            or not isinstance(marks, (int, float))
        ):
            raise ValueError(
                "AI returned invalid marks."
            )

        if not 0 <= marks <= max_marks:
            raise ValueError(
                "AI returned marks outside the allowed range."
            )

        percentage = (marks / max_marks) * 100

        # ------------------------------------------
        # ADAPTIVE DIFFICULTY ENGINE
        # ------------------------------------------

        current_difficulty = question.get(
            "difficulty", "easy"
        ).lower()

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

        if evaluation.get("status") in [
            "incorrect",
            "partially_correct"
        ]:

            try:
                misconception_result = detect_misconception(
                    concept=question.get(
                        "concept_tested",
                        question_text
                    ),
                    question=question_text,
                    correct_answer=correct_answer,
                    student_answer=student_answer,
                    evaluation_feedback=evaluation.get(
                        "feedback", ""
                    )
                )

                evaluation["misconception_analysis"] = (
                    misconception_result
                )

            except Exception as misconception_error:

                # Keep the assessment result even if
                # misconception detection fails.
                evaluation["misconception_analysis"] = (
                    "Misconception detection unavailable: "
                    f"{misconception_error}"
                )

        else:

            evaluation["misconception_analysis"] = (
                "No misconception analysis needed. "
                "Answer is correct."
            )

        options = question.get("options")
        if isinstance(options, dict) and options:
            student_match = re.match(r"^\s*([A-D])(?:\s*[.)]|\s+)", student_answer, re.I)
            correct_match = re.match(r"^\s*([A-D])(?:\s*[.)]|\s+)", str(correct_answer), re.I)

            if not correct_match:
                normalized_correct = re.sub(r"\W+", " ", str(correct_answer).lower()).strip()
                for key, value in options.items():
                    normalized_option = re.sub(r"\W+", " ", str(value).lower()).strip()
                    if normalized_option and normalized_option in normalized_correct:
                        correct_match = re.match(r"^([A-D])$", str(key), re.I)
                        if correct_match:
                            break

            student_key = student_match.group(1).upper() if student_match else ""
            correct_key = correct_match.group(1).upper() if correct_match else ""

            if not student_key:
                normalized_student = re.sub(r"\W+", " ", student_answer.lower()).strip()
                for key, value in options.items():
                    normalized_option = re.sub(r"\W+", " ", str(value).lower()).strip()
                    if normalized_student == normalized_option or normalized_student.startswith(normalized_option):
                        student_key = str(key).upper()
                        break

            if student_key and correct_key:
                is_correct = student_key == correct_key
                marks = max_marks if is_correct else 0

                selected_option = options.get(student_key) or options.get(student_key.lower()) or student_answer
                correct_option = options.get(correct_key) or options.get(correct_key.lower()) or correct_answer

                current_difficulty = question.get("difficulty", "easy").lower()
                if current_difficulty not in ["easy", "medium", "hard"]:
                    current_difficulty = "easy"

                next_difficulty = {
                    "easy": "medium" if is_correct else "easy",
                    "medium": "hard" if is_correct else "easy",
                    "hard": "hard" if is_correct else "medium",
                }[current_difficulty]

                return {
                    "status": "correct" if is_correct else "incorrect",
                    "marks_awarded": marks,
                    "max_marks": max_marks,
                    "feedback": explanation if is_correct else f"The correct answer is {correct_key}. {correct_option}. {explanation}",
                    "what_was_correct": selected_option if is_correct else "",
                    "what_was_missing": "" if is_correct else explanation,
                    "misconception": "None" if is_correct else f"The selected answer was {student_key}. {selected_option}",
                    "improvement_tip": "Review the explanation and apply the concept to a new example.",
                    "max_marks": max_marks,
                    "next_difficulty": next_difficulty,
                    "score_percentage": 100.0 if is_correct else 0.0,
                    "misconception_analysis": "No misconception analysis needed. Answer is correct." if is_correct else "The answer does not match the generated correct option.",
                }

        return evaluation

    except Exception as error:
        raise RuntimeError(
            f"Assessment evaluation failed: {error}"
        ) from error
