from unittest.mock import patch

from django.test import TestCase

from .adaptive_learning import (
    adapt_difficulty,
    get_assessment_progress,
    record_assessment_attempt,
)
from .models import LearningEvent


class AdaptiveDifficultyTests(TestCase):
    def test_difficulty_moves_gradually_after_repeated_performance(self):
        self.assertEqual(adapt_difficulty("easy", [100, 100]), "medium")
        self.assertEqual(adapt_difficulty("medium", [100, 100]), "hard")
        self.assertEqual(adapt_difficulty("hard", [100, 100]), "hard")
        self.assertEqual(adapt_difficulty("hard", [0, 0]), "medium")
        self.assertEqual(adapt_difficulty("medium", [0, 0]), "easy")
        self.assertEqual(adapt_difficulty("medium", [100, 50]), "medium")
        self.assertEqual(adapt_difficulty("easy", [100]), "easy")

    def _record_attempt(
        self,
        student_id,
        concept_id,
        difficulty,
        score,
        status="correct",
        prerequisites=None,
    ):
        return record_assessment_attempt(
            student_id=student_id,
            concept_id=concept_id,
            question={
                "question_id": f"{concept_id}-Q",
                "question": "Test question",
                "difficulty": difficulty,
                "prerequisite_concepts": prerequisites or [],
            },
            student_answer="Student answer",
            evaluation={
                "status": status,
                "score_percentage": score,
                "marks_awarded": score / 50,
                "max_marks": 2,
            },
            prerequisite_concepts=prerequisites or [],
        )

    def test_attempt_history_advances_easy_medium_hard_in_order(self):
        student_id = "learner-adaptive-sequence"
        concept_id = "AVL-ROTATIONS"

        first = self._record_attempt(
            student_id, concept_id, "easy", 100
        )
        self.assertEqual(first["next_difficulty"], "easy")

        second = self._record_attempt(
            student_id, concept_id, "easy", 100
        )
        self.assertEqual(second["next_difficulty"], "medium")

        third = self._record_attempt(
            student_id, concept_id, "medium", 100
        )
        self.assertEqual(third["next_difficulty"], "medium")

        fourth = self._record_attempt(
            student_id, concept_id, "medium", 100
        )
        self.assertEqual(fourth["next_difficulty"], "hard")
        self.assertEqual(
            fourth["progress"]["overall"]["total_questions_attempted"],
            4,
        )
        self.assertEqual(
            fourth["progress"]["selected_concept"]["accuracy_percentage"],
            100,
        )

    def test_repeated_struggles_lower_level_and_recommend_prerequisites(self):
        student_id = "learner-struggling"
        concept_id = "AVL-ROTATIONS"
        prerequisites = ["Tree rotations", "Balance factors"]

        self._record_attempt(
            student_id, concept_id, "hard", 0, "incorrect", prerequisites
        )
        result = self._record_attempt(
            student_id, concept_id, "hard", 0, "incorrect", prerequisites
        )

        self.assertEqual(result["next_difficulty"], "medium")
        self.assertEqual(
            result["recommendation"]["type"],
            "prerequisite_review",
        )
        self.assertIn("Tree rotations", result["recommendation"]["message"])

        self._record_attempt(
            student_id, concept_id, "medium", 0, "incorrect", prerequisites
        )
        next_result = self._record_attempt(
            student_id, concept_id, "medium", 0, "incorrect", prerequisites
        )
        self.assertEqual(next_result["next_difficulty"], "easy")

    def test_progress_is_separated_by_concept_and_learner(self):
        self._record_attempt(
            "learner-one", "AVL-ROTATIONS", "easy", 100
        )
        self._record_attempt(
            "learner-one", "AVL-ROTATIONS", "easy", 100
        )
        self._record_attempt(
            "learner-one", "BST-DELETION", "easy", 0, "incorrect"
        )
        self._record_attempt(
            "learner-two", "AVL-ROTATIONS", "easy", 0, "incorrect"
        )

        progress = get_assessment_progress(
            "learner-one",
            "BST-DELETION",
        )
        self.assertEqual(
            progress["overall"]["total_questions_attempted"],
            3,
        )
        self.assertEqual(
            progress["overall"]["correct_answers"],
            2,
        )
        self.assertEqual(
            progress["selected_concept"]["current_difficulty"],
            "easy",
        )
        self.assertEqual(
            len(progress["concept_performance"]),
            2,
        )
        self.assertEqual(
            LearningEvent.objects.filter(student_id="learner-two").count(),
            1,
        )


class AdaptiveAssessmentEndpointTests(TestCase):
    def test_generation_uses_saved_performance_and_returns_progress(self):
        student_id = "learner-generator"
        concept_id = "AVL-ROTATIONS"
        record_assessment_attempt(
            student_id,
            concept_id,
            {"question": "First", "difficulty": "easy"},
            "Correct response",
            {
                "status": "correct",
                "score_percentage": 100,
                "marks_awarded": 2,
                "max_marks": 2,
            },
        )
        record_assessment_attempt(
            student_id,
            concept_id,
            {"question": "Second", "difficulty": "easy"},
            "Correct response",
            {
                "status": "correct",
                "score_percentage": 100,
                "marks_awarded": 2,
                "max_marks": 2,
            },
        )

        generated = {
            "concept": "AVL rotations",
            "difficulty": "medium",
            "questions": [{
                "question": "Which rotation fixes this case?",
                "question_number": 1,
                "question_type": "MCQ",
                "options": {
                    "A": "LL",
                    "B": "LR",
                    "C": "RR",
                    "D": "RL",
                },
                "correct_answer": "B. LR",
                "explanation": "A zig-zag uses a double rotation.",
                "marks": 2,
            }],
        }

        with patch(
            "app.tutor.views.generate_questions",
            return_value=generated,
        ) as generate_questions:
            response = self.client.post(
                "/api/tutor/assessment/generate/",
                data={
                    "student_id": student_id,
                    "concept_id": concept_id,
                    "concept": "AVL rotations",
                    "concept_title": "AVL rotations",
                    "difficulty": "easy",
                    "num_questions": 1,
                    "prerequisite_concepts": ["Balance factors"],
                },
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            generate_questions.call_args.kwargs["difficulty"],
            "medium",
        )
        self.assertEqual(
            generate_questions.call_args.kwargs[
                "previous_performance"
            ]["total_questions_attempted"],
            2,
        )
        result = response.json()
        self.assertEqual(result["questions"][0]["concept_id"], concept_id)
        self.assertEqual(
            result["progress"]["selected_concept"]["current_difficulty"],
            "medium",
        )

    def test_evaluation_endpoint_persists_attempt_and_returns_progress(self):
        evaluation = {
            "status": "incorrect",
            "marks_awarded": 0,
            "max_marks": 2,
            "score_percentage": 0,
            "next_difficulty": "easy",
            "misconception_analysis": {
                "classification": "incorrect",
                "misconception_detected": False,
                "misconception": "",
                "evidence": "",
                "why_confused": "",
                "correct_mental_model": "Use a double rotation.",
                "recommended_activity": "Trace the rotations.",
                "prerequisite_concepts": [],
            },
        }

        with patch(
            "app.tutor.views.evaluate_answer",
            return_value=evaluation,
        ):
            response = self.client.post(
                "/api/tutor/assessment/evaluate/",
                data={
                    "student_id": "learner-evaluate",
                    "concept_id": "AVL-ROTATIONS",
                    "question": {
                        "question": "Which rotation?",
                        "correct_answer": "LR",
                        "marks": 2,
                        "difficulty": "easy",
                        "concept_id": "AVL-ROTATIONS",
                    },
                    "student_answer": "Single rotation",
                },
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            LearningEvent.objects.filter(
                student_id="learner-evaluate",
                event_type="assessment_attempt",
            ).count(),
            1,
        )
        result = response.json()
        self.assertEqual(
            result["progress"]["overall"]["total_questions_attempted"],
            1,
        )
        self.assertEqual(
            result["progress"]["overall"]["incorrect_answers"],
            1,
        )
