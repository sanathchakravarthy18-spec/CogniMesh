import json
from types import SimpleNamespace
from unittest.mock import patch

from django.test import TestCase

from app.tutor.misconception_detector import detect_misconception


def _analysis_response(
    classification,
    student_answer,
    misconception_detected=False,
):
    evidence = (
        student_answer
        if misconception_detected
        else ""
    )
    return {
        "classification": classification,
        "misconception_detected": misconception_detected,
        "misconception": (
            "A single rotation can fix a zig-zag imbalance."
            if misconception_detected
            else ""
        ),
        "evidence": evidence,
        "why_confused": (
            "The single and double rotation cases are easy to mix up."
            if misconception_detected
            else ""
        ),
        "correct_mental_model": (
            "A zig-zag imbalance needs two rotations: first at the child, "
            "then at the unbalanced node."
        ),
        "recommended_activity": (
            "Draw the three nodes before and after each rotation."
        ),
        "prerequisite_concepts": ["AVL balance factors"],
    }


class MisconceptionDetectorTests(TestCase):
    def test_analysis_distinguishes_answer_types(self):
        cases = [
            (
                "A left rotation fixes every AVL imbalance.",
                "misconception",
                True,
            ),
            ("The tree needs a rotation.", "incomplete", False),
            ("Maybe, I'm not sure.", "vague", False),
            ("Use the root's cousin.", "incorrect", False),
        ]

        for answer, classification, detected in cases:
            with self.subTest(classification=classification):
                payload = _analysis_response(
                    classification,
                    answer,
                    detected,
                )
                with patch(
                    "app.tutor.misconception_detector.client.models.generate_content",
                    return_value=SimpleNamespace(text=json.dumps(payload)),
                ):
                    result = detect_misconception(
                        concept="AVL rotations",
                        student_answer=answer,
                        question="How do you fix this imbalance?",
                        correct_answer="Apply an LR double rotation.",
                    )

                self.assertEqual(result["classification"], classification)
                self.assertIs(
                    result["misconception_detected"],
                    detected,
                )
                if detected:
                    self.assertEqual(result["evidence"], answer)
                else:
                    self.assertEqual(result["misconception"], "")
                    self.assertEqual(result["evidence"], "")

    def test_unverifiable_evidence_fails_closed(self):
        payload = _analysis_response(
            "misconception",
            "a single right rotation fixes it",
            True,
        )
        payload["evidence"] = "The learner said something different."

        with patch(
            "app.tutor.misconception_detector.client.models.generate_content",
            return_value=SimpleNamespace(text=json.dumps(payload)),
        ):
            result = detect_misconception(
                concept="AVL rotations",
                student_answer="a single right rotation fixes it",
            )

        self.assertEqual(
            result["classification"],
            "insufficient_evidence",
        )
        self.assertFalse(result["misconception_detected"])
        self.assertEqual(result["evidence"], "")

    def test_invalid_gemini_json_returns_safe_error(self):
        with patch(
            "app.tutor.misconception_detector.client.models.generate_content",
            return_value=SimpleNamespace(text="not json"),
        ):
            with self.assertRaisesRegex(
                RuntimeError,
                "Misconception analysis returned an invalid response",
            ):
                detect_misconception(
                    concept="AVL rotations",
                    student_answer="I think this needs a rotation.",
                )


class AssessmentEvaluationEndpointTests(TestCase):
    def test_invalid_answer_is_rejected_without_calling_gemini(self):
        with patch(
            "app.tutor.assessment_engine.client.models.generate_content"
        ) as generate_content:
            response = self.client.post(
                "/api/tutor/assessment/evaluate/",
                data={
                    "question": {"question": "Question"},
                    "student_answer": "   ",
                },
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 400)
        generate_content.assert_not_called()

    def test_invalid_gemini_evaluation_returns_safe_service_error(self):
        with patch(
            "app.tutor.assessment_engine.client.models.generate_content",
            return_value=SimpleNamespace(text="provider response secret"),
        ):
            response = self.client.post(
                "/api/tutor/assessment/evaluate/",
                data={
                    "question": {
                        "question": "How do you fix this imbalance?",
                        "correct_answer": "Apply an LR double rotation.",
                        "explanation": "A zig-zag needs two rotations.",
                        "marks": 2,
                        "concept_tested": "AVL rotations",
                        "difficulty": "easy",
                    },
                    "student_answer": "A single rotation.",
                },
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 503)
        self.assertNotIn("provider response secret", response.content.decode())

    def test_endpoint_returns_structured_analysis_for_answer_types(self):
        cases = [
            ("correct", "none", "The left subtree is taller."),
            ("partially_correct", "incomplete", "The tree needs a rotation."),
            (
                "incorrect",
                "misconception",
                "A single rotation fixes the zig-zag imbalance.",
            ),
            ("incorrect", "incorrect", "Use the root's cousin."),
            ("incorrect", "vague", "Maybe, I'm not sure."),
        ]

        for status_value, classification, answer in cases:
            with self.subTest(classification=classification):
                evaluation = {
                    "status": status_value,
                    "marks_awarded": 2 if status_value == "correct" else 0,
                    "max_marks": 2,
                    "feedback": "Review the rotation needed for this case.",
                    "what_was_correct": "",
                    "what_was_missing": "Choose the rotation for the imbalance.",
                    "misconception": "",
                    "improvement_tip": "Compare the child balance factor.",
                }
                model_responses = [
                    SimpleNamespace(text=json.dumps(evaluation))
                ]

                if status_value != "correct":
                    model_responses.append(
                        SimpleNamespace(
                            text=json.dumps(
                                _analysis_response(
                                    classification,
                                    answer,
                                    classification == "misconception",
                                )
                            )
                        )
                    )

                with patch(
                    "app.tutor.assessment_engine.client.models.generate_content",
                    side_effect=model_responses,
                ) as generate_content:
                    response = self.client.post(
                        "/api/tutor/assessment/evaluate/",
                        data={
                            "question": {
                                "question": "How do you fix the imbalance?",
                                "correct_answer": "Apply an LR double rotation.",
                                "explanation": "A zig-zag needs two rotations.",
                                "marks": 2,
                                "concept_tested": "AVL rotations",
                                "difficulty": "easy",
                            },
                            "student_answer": answer,
                        },
                        content_type="application/json",
                    )

                self.assertEqual(response.status_code, 200)
                result = response.json()
                analysis = result["misconception_analysis"]
                self.assertEqual(analysis["classification"], classification)
                self.assertEqual(
                    analysis["misconception_detected"],
                    classification == "misconception",
                )
                self.assertEqual(
                    generate_content.call_count,
                    1 if status_value == "correct" else 2,
                )
