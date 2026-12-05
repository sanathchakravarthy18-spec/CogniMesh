from decimal import Decimal
from unittest.mock import patch

from django.test import TestCase
from rest_framework.test import APIClient

from .models import StudentMastery


class SkillPassportApiTests(TestCase):
    def test_passport_returns_only_concepts_meeting_evidence_thresholds(self):
        StudentMastery.objects.create(
            student_id="passport-student",
            concept_id="verified-concept",
            mastery_score=82,
            evidence_count=2,
        )
        StudentMastery.objects.create(
            student_id="passport-student",
            concept_id="developing-concept",
            mastery_score=65,
            evidence_count=2,
        )

        response = APIClient().get(
            "/api/passport/?student_id=passport-student"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["skills"]), 1)
        self.assertEqual(response.data["skills"][0]["skill_name"], "verified-concept")
        self.assertEqual(
            response.data["skills"][0]["verification_status"],
            "Evidence verified",
        )


class FacultyAiGradingTests(TestCase):
    @patch(
        "app.tutor.assessment_engine._generate_with_retry",
        return_value=(
            '{"marks_awarded": 8.5, "feedback": "Good reasoning.", '
            '"strengths": ["Correct principle"], "improvements": ["Add an example"]}'
        ),
    )
    def test_written_submission_grading_returns_validated_rubric_suggestion(self, generate):
        from app.tutor.assessment_engine import grade_written_submission

        result = grade_written_submission(
            assessment_title="Short response",
            rubric="Correctness and evidence",
            submission="The student's response.",
            max_marks=10,
        )

        self.assertEqual(result["marks_awarded"], 8.5)
        self.assertEqual(result["strengths"], ["Correct principle"])
        generate.assert_called_once()

    @patch(
        "app.tutor.assessment_engine._generate_with_retry",
        return_value=(
            '{"marks_awarded": 11, "feedback": "Too many marks.", '
            '"strengths": [], "improvements": []}'
        ),
    )
    def test_written_submission_grading_rejects_marks_above_maximum(self, _generate):
        from app.tutor.assessment_engine import grade_written_submission

        with self.assertRaises(RuntimeError):
            grade_written_submission(
                assessment_title="Short response",
                rubric="Correctness and evidence",
                submission="The student's response.",
                max_marks=10,
            )


class FacultyGradebookApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        response = self.client.post(
            "/api/faculty/gradebook/classes/",
            {"name": "CS 201 - Section A", "subject": "Data Structures", "term": "Fall"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.class_id = response.data["id"]

        response = self.client.post(
            f"/api/faculty/gradebook/classes/{self.class_id}/students/",
            {"student_id": "student-01", "full_name": "A Student"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)

        response = self.client.post(
            f"/api/faculty/gradebook/classes/{self.class_id}/items/",
            {
                "title": "Short response",
                "max_marks": 10,
                "rubric": "Award marks for an accurate explanation and a relevant example.",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.grade_item_id = response.data["id"]

    @patch(
        "app.intelligence.gradebook_views.grade_written_submission",
        return_value={
            "marks_awarded": 8.5,
            "feedback": "The explanation is mostly accurate.",
            "strengths": ["Relevant example"],
            "improvements": ["Clarify one key step"],
        },
    )
    def test_ai_suggestion_waits_for_faculty_to_save_final_mark(self, grade_submission):
        response = self.client.post(
            "/api/faculty/gradebook/ai-suggestion/",
            {
                "grade_item_id": self.grade_item_id,
                "student_id": "student-01",
                "submission_text": "The student's written explanation.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            Decimal(response.data["ai_suggested_marks"]),
            Decimal("8.50"),
        )
        self.assertIsNone(response.data["marks_awarded"])
        grade_submission.assert_called_once()

        response = self.client.post(
            "/api/faculty/gradebook/grades/",
            {
                "grade_item_id": self.grade_item_id,
                "student_id": "student-01",
                "marks_awarded": "7.5",
                "submission_text": "The student's written explanation.",
                "feedback": "Please expand on the example.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(Decimal(response.data["marks_awarded"]), Decimal("7.50"))
        self.assertEqual(
            Decimal(response.data["ai_suggested_marks"]),
            Decimal("8.50"),
        )

    def test_marks_cannot_exceed_assessment_maximum(self):
        response = self.client.post(
            "/api/faculty/gradebook/grades/",
            {
                "grade_item_id": self.grade_item_id,
                "student_id": "student-01",
                "marks_awarded": "10.01",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("maximum", response.data["error"])

    def test_class_detail_returns_roster_assessments_and_grades(self):
        self.client.post(
            "/api/faculty/gradebook/grades/",
            {
                "grade_item_id": self.grade_item_id,
                "student_id": "student-01",
                "marks_awarded": 9,
            },
            format="json",
        )

        response = self.client.get(
            f"/api/faculty/gradebook/classes/{self.class_id}/"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["students"][0]["student_id"], "student-01")
        self.assertEqual(
            Decimal(response.data["items"][0]["grades"][0]["marks_awarded"]),
            Decimal("9.00"),
        )
