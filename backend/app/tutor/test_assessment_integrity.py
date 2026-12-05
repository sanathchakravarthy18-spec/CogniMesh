import uuid
from unittest.mock import patch

from django.test import TestCase

from app.intelligence.models import LearningEvent
from app.syllabus.models import Concept, Module, Syllabus
from app.tutor.models import AssessmentAttempt


_QUESTION = {
    "question_number": 1,
    "question": "Which structure stores sorted keys?",
    "question_type": "MCQ",
    "options": {
        "A": "Array",
        "B": "Binary search tree",
        "C": "Stack",
        "D": "Queue",
    },
    "correct_answer": "B. Binary search tree",
    "explanation": "A binary search tree maintains an ordering invariant.",
    "marks": 2,
    "concept_tested": "Data structures",
    "difficulty": "easy",
}


class AssessmentIntegrityEndpointTests(TestCase):
    def setUp(self):
        syllabus = Syllabus.objects.create(
            title="Integrity test subject",
            pdf_file="",
            status="processed",
        )
        module = Module.objects.create(
            syllabus=syllabus,
            module_number=1,
            title="Foundations",
        )
        self.concept = Concept.objects.create(module=module, title="Data structures")
        self.attempt_id = str(uuid.uuid4())
        self.student_id = "integrity-test-student"
        self.attempt = AssessmentAttempt.objects.create(
            attempt_id=self.attempt_id,
            student_id=self.student_id,
            concept_id=str(self.concept.concept_id),
            concept_title=self.concept.title,
            difficulty="easy",
            questions=[_QUESTION],
        )

    def test_allowed_integrity_events_are_persisted_with_attempt_reference(self):
        response = self.client.post(
            "/api/tutor/assessment/integrity-event/",
            data={
                "student_id": self.student_id,
                "concept_id": str(self.concept.concept_id),
                "attempt_id": self.attempt_id,
                "event_type": "paste_attempt",
            },
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 201)
        event = LearningEvent.objects.get(event_type="assessment_integrity_violation")
        self.assertEqual(event.student_id, self.student_id)
        self.assertEqual(event.concept_id, str(self.concept.concept_id))
        self.assertEqual(event.event_data["attempt_id"], self.attempt_id)
        self.assertEqual(event.event_data["violation_type"], "paste_attempt")

    def test_invalid_integrity_events_are_rejected_without_persistence(self):
        response = self.client.post(
            "/api/tutor/assessment/integrity-event/",
            data={
                "student_id": self.student_id,
                "concept_id": str(self.concept.concept_id),
                "attempt_id": self.attempt_id,
                "event_type": "arbitrary",
            },
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            LearningEvent.objects.filter(event_type="assessment_integrity_violation").count(),
            0,
        )

    def test_invalid_identifiers_are_rejected(self):
        response = self.client.post(
            "/api/tutor/assessment/integrity-event/",
            data={
                "student_id": self.student_id,
                "concept_id": "not-a-concept-id",
                "attempt_id": self.attempt_id,
                "event_type": "screenshot_shortcut",
            },
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            LearningEvent.objects.filter(event_type="assessment_integrity_violation").count(),
            0,
        )

    def test_question_generation_keeps_answer_key_on_server(self):
        question = dict(_QUESTION)
        with patch(
            "app.tutor.views.generate_questions",
            return_value={"questions": [question], "difficulty": "easy"},
        ):
            response = self.client.post(
                "/api/tutor/assessment/generate/",
                data={
                    "student_id": self.student_id,
                    "concept_id": str(self.concept.concept_id),
                    "attempt_id": str(uuid.uuid4()),
                    "difficulty": "easy",
                    "num_questions": 1,
                },
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 201)
        returned_question = response.json()["questions"][0]
        self.assertNotIn("correct_answer", returned_question)
        self.assertNotIn("explanation", returned_question)
        attempt = AssessmentAttempt.objects.get(attempt_id=response.json()["attempt_id"])
        self.assertEqual(attempt.questions[0]["correct_answer"], _QUESTION["correct_answer"])

    def test_evaluation_uses_saved_question_and_persists_answer(self):
        evaluation = {
            "status": "correct",
            "marks_awarded": 2,
            "max_marks": 2,
            "feedback": "Correct.",
            "what_was_correct": "Recognized the ordering invariant.",
        }
        with patch("app.tutor.views.evaluate_answer", return_value=evaluation) as evaluate:
            response = self.client.post(
                "/api/tutor/assessment/evaluate/",
                data={
                    "student_id": self.student_id,
                    "attempt_id": self.attempt_id,
                    "question_number": 1,
                    "student_answer": "B. Binary search tree",
                    "question": {"correct_answer": "Injected answer"},
                },
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            evaluate.call_args.kwargs["question"]["correct_answer"],
            _QUESTION["correct_answer"],
        )
        self.attempt.refresh_from_db()
        self.assertEqual(self.attempt.evaluations["1"]["student_answer"], "B. Binary search tree")
        self.assertEqual(self.attempt.status, AssessmentAttempt.Status.COMPLETED)
