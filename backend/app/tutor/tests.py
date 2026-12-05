import json
import uuid
from types import SimpleNamespace
from unittest.mock import patch

from django.test import TestCase

from app.tutor.models import AssessmentAttempt
from app.tutor.assessment_engine import evaluate_teach_back
from app.tutor.misconception_detector import detect_misconception
from app.intelligence.models import LearningEvent, LearningSession, StudentMastery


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
    def create_attempt(self, question):
        student_id = "assessment-evaluation-student"
        question = {**question, "question_number": 1}
        attempt = AssessmentAttempt.objects.create(
            attempt_id=uuid.uuid4(),
            student_id=student_id,
            concept_id="AVL-ROTATIONS",
            concept_title="AVL rotations",
            difficulty="easy",
            questions=[question],
        )
        return {
            "student_id": student_id,
            "attempt_id": str(attempt.attempt_id),
            "question_number": 1,
        }

    def test_invalid_answer_is_rejected_without_calling_gemini(self):
        payload = self.create_attempt({"question": "Question"})
        payload["student_answer"] = "   "
        with patch(
            "app.tutor.assessment_engine.client.models.generate_content"
        ) as generate_content:
            response = self.client.post(
                "/api/tutor/assessment/evaluate/",
                data=payload,
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 400)
        generate_content.assert_not_called()

    def test_invalid_gemini_evaluation_returns_safe_service_error(self):
        payload = self.create_attempt({
            "question": "How do you fix this imbalance?",
            "correct_answer": "Apply an LR double rotation.",
            "explanation": "A zig-zag needs two rotations.",
            "marks": 2,
            "concept_tested": "AVL rotations",
            "difficulty": "easy",
        })
        payload["student_answer"] = "A single rotation."
        with patch(
            "app.tutor.assessment_engine.client.models.generate_content",
            return_value=SimpleNamespace(text="provider response secret"),
        ):
            response = self.client.post(
                "/api/tutor/assessment/evaluate/",
                data=payload,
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

                payload = self.create_attempt({
                    "question": "How do you fix the imbalance?",
                    "correct_answer": "Apply an LR double rotation.",
                    "explanation": "A zig-zag needs two rotations.",
                    "marks": 2,
                    "concept_tested": "AVL rotations",
                    "difficulty": "easy",
                })
                payload["student_answer"] = answer
                with patch(
                    "app.tutor.assessment_engine.client.models.generate_content",
                    side_effect=model_responses,
                ) as generate_content:
                    response = self.client.post(
                        "/api/tutor/assessment/evaluate/",
                        data=payload,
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


def _teach_back_evaluation(
    *,
    score=95,
    understanding_level="excellent",
    correct=None,
    missing=None,
    incorrect=None,
):
    return {
        "score": score,
        "understanding_level": understanding_level,
        "conceptual_accuracy": score,
        "completeness": score,
        "clarity": score,
        "important_points_understood": correct or [],
        "what_was_explained_correctly": correct or [],
        "missing_concepts": missing or [],
        "incorrect_understanding": incorrect or [],
        "personalized_feedback": "You explained the core idea clearly.",
        "suggestions_for_improvement": ["Add a concrete example."],
        "recommended_next_activity": "Explain a worked example aloud.",
    }


class TeachBackEvaluationTests(TestCase):
    @patch("app.tutor.tutor_agent.time.sleep")
    def test_temporary_provider_error_retries_before_scoring(self, sleep):
        response_text = json.dumps(_teach_back_evaluation())
        with patch(
            "app.tutor.assessment_engine.client.models.generate_content",
            side_effect=[
                RuntimeError("503 UNAVAILABLE"),
                SimpleNamespace(text=response_text),
            ],
        ) as generate_content:
            result = evaluate_teach_back(
                concept="AVL Tree Rotations",
                reference_explanation="Rotations restore AVL balance.",
                student_explanation="Rotations restore the height balance.",
            )

        self.assertEqual(result["score"], 95)
        self.assertEqual(generate_content.call_count, 2)
        sleep.assert_called_once_with(1)

    def test_selected_learning_preference_prioritizes_matching_formats(self):
        with patch(
            "app.tutor.assessment_engine.client.models.generate_content",
            return_value=SimpleNamespace(
                text=json.dumps(_teach_back_evaluation())
            ),
        ):
            result = evaluate_teach_back(
                concept="AVL Tree Rotations",
                reference_explanation="Rotations restore AVL balance.",
                student_explanation="Rotations restore the height balance.",
                learning_preference="visual",
            )

        self.assertEqual(
            result["study_resources"]["recommended_formats"],
            ["flowchart", "concept_graph"],
        )
        self.assertTrue(result["study_resources"]["flowchart"])
        self.assertTrue(result["study_resources"]["concept_graph"]["nodes"])

    def test_evaluator_handles_excellent_partial_incorrect_and_short_answers(self):
        cases = [
            {
                "answer": (
                    "An AVL tree keeps each node's left and right subtree "
                    "heights within one, using rotations when needed."
                ),
                "evaluation": _teach_back_evaluation(
                    correct=["Explained the balance rule and why rotations are used."],
                ),
                "misconception": False,
            },
            {
                "answer": "AVL trees stay balanced by rotating nodes.",
                "evaluation": _teach_back_evaluation(
                    score=55,
                    understanding_level="developing",
                    correct=["Recognized that rotations restore balance."],
                    missing=["Explain the balance-factor limit."],
                ),
                "misconception": False,
            },
            {
                "answer": "Every AVL imbalance can be fixed with one rotation.",
                "evaluation": _teach_back_evaluation(
                    score=25,
                    understanding_level="limited",
                    incorrect=["Every AVL imbalance can be fixed with one rotation."],
                ),
                "misconception": True,
            },
            {
                "answer": "AVL rotations.",
                "evaluation": _teach_back_evaluation(
                    score=8,
                    understanding_level="insufficient_evidence",
                ),
                "misconception": False,
            },
        ]

        for case in cases:
            with self.subTest(answer=case["answer"]):
                detector_result = _analysis_response(
                    "misconception",
                    case["answer"],
                    True,
                )
                with patch(
                    "app.tutor.assessment_engine.client.models.generate_content",
                    return_value=SimpleNamespace(
                        text=json.dumps(case["evaluation"])
                    ),
                ) as generate_content:
                    with patch(
                        "app.tutor.assessment_engine.detect_misconception",
                        return_value=detector_result,
                    ) as detect:
                        result = evaluate_teach_back(
                            concept="AVL Tree Rotations",
                            reference_explanation=(
                                "AVL balance factors must be -1, 0, or 1. "
                                "Rotations restore balance."
                            ),
                            student_explanation=case["answer"],
                        )

                self.assertEqual(result["score"], case["evaluation"]["score"])
                self.assertEqual(
                    result["understanding_level"],
                    case["evaluation"]["understanding_level"],
                )
                self.assertEqual(
                    bool(result["misconception_analysis"]["misconception_detected"]),
                    case["misconception"],
                )
                self.assertEqual(generate_content.call_count, 1)
                self.assertEqual(detect.called, case["misconception"])
                self.assertIn(
                    "meaning rather than exact wording",
                    " ".join(
                        generate_content.call_args.kwargs["contents"].split()
                    ),
                )

    def test_empty_explanation_is_rejected_before_gemini(self):
        with patch(
            "app.tutor.assessment_engine.client.models.generate_content"
        ) as generate_content:
            with self.assertRaisesRegex(ValueError, "Student explanation is required"):
                evaluate_teach_back(
                    concept="AVL rotations",
                    reference_explanation="AVL trees use rotations.",
                    student_explanation="  ",
                )

        generate_content.assert_not_called()

    def test_voice_transcript_is_evaluated_and_saved_as_a_timestamped_event(self):
        evaluation = _teach_back_evaluation(
            correct=["Explained how rotations restore AVL balance."],
        )
        with patch(
            "app.tutor.assessment_engine.client.models.generate_content",
            return_value=SimpleNamespace(text=json.dumps(evaluation)),
        ):
            response = self.client.post(
                "/api/tutor/socratic/follow-up/",
                data={
                    "evaluation_mode": "teach_back",
                    "student_id": "learner-teachback",
                    "concept_id": "AVL-ROTATIONS",
                    "concept": "AVL Tree Rotations",
                    "reference_explanation": "Rotations maintain AVL balance.",
                    "student_answer": "Rotations restore the height balance.",
                    "input_mode": "voice_transcript",
                },
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertEqual(result["evaluation"]["score"], 95)
        self.assertEqual(result["evaluation"]["grade"], "A")
        self.assertEqual(result["study_resources"]["recommended_formats"], [
            "flowchart",
            "concept_graph",
            "flashcards",
            "interactive_teaching",
        ])
        self.assertEqual(result["attempt"]["input_mode"], "voice_transcript")
        self.assertTrue(result["attempt"]["timestamp"])

        session = LearningSession.objects.get(session_id=result["attempt"]["session_id"])
        self.assertEqual(session.evaluation["score"], 95)
        mastery = StudentMastery.objects.get(
            student_id="learner-teachback",
            concept_id="AVL-ROTATIONS",
        )
        self.assertEqual(mastery.mastery_score, 95)
        self.assertEqual(mastery.evidence_count, 1)

        event = LearningEvent.objects.get(
            student_id="learner-teachback",
            event_type="teach_back_evaluation",
        )
        self.assertEqual(event.concept_id, "AVL-ROTATIONS")
        self.assertEqual(event.event_data["score"], 95)
        self.assertEqual(
            event.event_data["student_explanation"],
            "Rotations restore the height balance.",
        )

    def test_empty_submission_is_rejected_and_not_persisted(self):
        with patch(
            "app.tutor.assessment_engine.client.models.generate_content"
        ) as generate_content:
            response = self.client.post(
                "/api/tutor/socratic/follow-up/",
                data={
                    "evaluation_mode": "teach_back",
                    "student_id": "learner-empty-teachback",
                    "concept_id": "AVL-ROTATIONS",
                    "concept": "AVL rotations",
                    "reference_explanation": "Rotations preserve balance.",
                    "student_answer": " ",
                },
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            LearningEvent.objects.filter(
                student_id="learner-empty-teachback",
                event_type="teach_back_evaluation",
            ).count(),
            0,
        )
        generate_content.assert_not_called()

    def test_invalid_gemini_response_is_not_saved_or_exposed(self):
        with patch(
            "app.tutor.assessment_engine.client.models.generate_content",
            return_value=SimpleNamespace(text="provider response secret"),
        ):
            response = self.client.post(
                "/api/tutor/socratic/follow-up/",
                data={
                    "evaluation_mode": "teach_back",
                    "student_id": "learner-invalid-teachback",
                    "concept_id": "AVL-ROTATIONS",
                    "concept": "AVL rotations",
                    "reference_explanation": "Rotations preserve balance.",
                    "student_answer": "Rotations change links.",
                },
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 503)
        self.assertNotIn("provider response secret", response.content.decode())
        self.assertEqual(
            LearningEvent.objects.filter(
                student_id="learner-invalid-teachback",
                event_type="teach_back_evaluation",
            ).count(),
            0,
        )

    def test_socratic_only_request_keeps_existing_response_format(self):
        with patch(
            "app.tutor.views.generate_follow_up",
            return_value="What evidence supports that idea?",
        ):
            response = self.client.post(
                "/api/tutor/socratic/follow-up/",
                data={
                    "concept": "AVL rotations",
                    "student_answer": "Rotations restore balance.",
                    "original_question": "What do rotations do?",
                },
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["analysis"],
            "What evidence supports that idea?",
        )
