from types import SimpleNamespace
from unittest.mock import patch

from django.test import TestCase

from app.syllabus.models import Concept, Module, Syllabus
from app.tutor.models import VivaSession
from app.tutor.tutor_agent import _generate_with_retry
from app.tutor.viva_engine import _generate_json, adapt_difficulty, evaluate_viva


class VivaEndpointTests(TestCase):
    def setUp(self):
        self.syllabus = Syllabus.objects.create(
            title="Algorithms",
            pdf_file="",
            status="processed",
        )
        self.module = Module.objects.create(
            syllabus=self.syllabus,
            module_number=1,
            title="Trees",
            description="Tree operations and rotations.",
        )
        self.concept = Concept.objects.create(
            module=self.module,
            title="AVL rotations",
            description="Rotations restore height balance.",
        )
        self.student_id = "viva-test-student"

    def test_topics_return_subject_module_and_available_concepts(self):
        response = self.client.get("/api/tutor/viva/topics/")

        self.assertEqual(response.status_code, 200)
        topic = response.json()["subjects"][0]["modules"][0]["topics"][0]
        self.assertEqual(topic["title"], "AVL rotations")

    def test_start_requires_student_id_and_valid_duration(self):
        with patch("app.tutor.views.generate_initial_question") as generate_question:
            missing_id = self.client.post(
                "/api/tutor/viva/start/",
                data={"concept_id": self.concept.pk},
                content_type="application/json",
            )
            invalid_duration = self.client.post(
                "/api/tutor/viva/start/",
                data={
                    "student_id": self.student_id,
                    "concept_id": self.concept.pk,
                    "duration_minutes": 7,
                },
                content_type="application/json",
            )

        self.assertEqual(missing_id.status_code, 400)
        self.assertEqual(invalid_duration.status_code, 400)
        generate_question.assert_not_called()
        self.assertEqual(VivaSession.objects.count(), 0)

    def test_start_saves_topic_and_initial_exam_question(self):
        with patch(
            "app.tutor.views.generate_initial_question",
            return_value="Explain why AVL trees use rotations.",
        ):
            response = self.client.post(
                "/api/tutor/viva/start/",
                data={
                    "student_id": self.student_id,
                    "concept_id": self.concept.pk,
                    "difficulty": "Beginner",
                    "duration_minutes": 10,
                },
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 201)
        session = VivaSession.objects.get()
        self.assertEqual(session.concept_title, "AVL rotations")
        self.assertEqual(session.duration_minutes, 10)
        self.assertIn("height balance", session.source_context)
        self.assertEqual(
            response.json()["conversation"][0]["question"],
            "Explain why AVL trees use rotations.",
        )

    def test_answer_persists_feedback_and_adapts_next_question(self):
        session = VivaSession.objects.create(
            student_id=self.student_id,
            concept=self.concept,
            subject_title=self.syllabus.title,
            module_title=self.module.title,
            concept_title=self.concept.title,
            source_context="AVL rotations restore height balance.",
            difficulty="Beginner",
            duration_minutes=5,
            conversation=[{
                "question": "What do rotations achieve?",
                "answer": "",
                "evaluation": None,
                "difficulty": "Beginner",
            }],
        )
        result = {
            "answer_score": 90,
            "feedback": "You correctly linked rotations to height balance.",
            "strengths": ["Identified the balance goal."],
            "gaps": [],
            "misconceptions": [],
            "next_question": "How does an LR case differ from a single rotation?",
        }
        with patch(
            "app.tutor.views.evaluate_answer_and_follow_up",
            return_value=result,
        ) as evaluate:
            response = self.client.post(
                f"/api/tutor/viva/{session.session_id}/answer/",
                data={"student_id": self.student_id, "answer": "They restore height balance."},
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 200)
        session.refresh_from_db()
        self.assertEqual(session.conversation[0]["answer"], "They restore height balance.")
        self.assertEqual(session.conversation[0]["evaluation"]["answer_score"], 90)
        self.assertEqual(session.difficulty, "Intermediate")
        self.assertEqual(session.conversation[1]["question"], result["next_question"])
        self.assertEqual(evaluate.call_args.kwargs["context"], session.source_context)

    def test_end_saves_report_and_history_is_scoped_to_student_id(self):
        session = VivaSession.objects.create(
            student_id=self.student_id,
            concept=self.concept,
            subject_title=self.syllabus.title,
            module_title=self.module.title,
            concept_title=self.concept.title,
            source_context="AVL rotations restore height balance.",
            difficulty="Beginner",
            duration_minutes=5,
            conversation=[{
                "question": "What do rotations achieve?",
                "answer": "They restore height balance.",
                "evaluation": {"answer_score": 85, "feedback": "Correct."},
                "difficulty": "Beginner",
            }],
        )
        report = {"score": 82, "grade": "A", "criteria": {}, "answer_evaluations": []}
        with patch("app.tutor.views.evaluate_viva", return_value=report):
            response = self.client.post(
                f"/api/tutor/viva/{session.session_id}/end/",
                data={"student_id": self.student_id},
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 200)
        session.refresh_from_db()
        self.assertEqual(session.status, VivaSession.Status.COMPLETED)
        self.assertEqual(session.report["score"], 82)

        history = self.client.get(
            "/api/tutor/viva/history/",
            {"student_id": self.student_id},
        )
        other_history = self.client.get(
            "/api/tutor/viva/history/",
            {"student_id": "another-student"},
        )
        self.assertEqual(len(history.json()["sessions"]), 1)
        self.assertEqual(other_history.json()["sessions"], [])


class VivaEvaluationTests(TestCase):
    @patch("app.tutor.viva_engine.client", object())
    @patch(
        "app.tutor.viva_engine._generate_with_retry",
        return_value='```json\n{"question":"Explain AVL balance."}\n```',
    )
    def test_json_generation_uses_shared_retry_helper(self, generate_with_retry):
        result = _generate_json("exam prompt")

        self.assertEqual(result, {"question": "Explain AVL balance."})
        generate_with_retry.assert_called_once()
        self.assertEqual(generate_with_retry.call_args.args, ("exam prompt",))

    @patch("app.tutor.tutor_agent.time.sleep")
    @patch("app.tutor.tutor_agent.client")
    def test_transient_provider_error_is_retried(self, client, sleep):
        client.models.generate_content.side_effect = [
            RuntimeError("503 UNAVAILABLE"),
            SimpleNamespace(text='{"question":"Try a rotation example."}'),
        ]

        result = _generate_with_retry("exam prompt", preferred_model="test-model")

        self.assertEqual(result, '{"question":"Try a rotation example."}')
        self.assertEqual(client.models.generate_content.call_count, 2)
        sleep.assert_called_once_with(1)

    def test_difficulty_adapts_up_down_and_stays_within_bounds(self):
        self.assertEqual(adapt_difficulty("Beginner", 90), "Intermediate")
        self.assertEqual(adapt_difficulty("Advanced", 90), "Advanced")
        self.assertEqual(adapt_difficulty("Intermediate", 20), "Beginner")
        self.assertEqual(adapt_difficulty("Beginner", 60), "Beginner")

    def test_final_score_uses_server_computed_weighted_criteria(self):
        result = {
            "criteria": {
                "conceptual_understanding": 100,
                "technical_correctness": 80,
                "application_problem_solving": 50,
                "depth_of_explanation": 40,
                "logical_reasoning": 30,
            },
            "strengths": ["Explained the balance goal."],
            "weaknesses": ["Needs to compare rotation cases."],
            "misconceptions": [],
            "concepts_understood": ["AVL balance"],
            "concepts_to_review": ["Double rotations"],
            "recommendations": ["Trace an LR example."],
        }
        conversation = [{
            "question": "What do rotations achieve?",
            "answer": "They restore height balance.",
            "evaluation": {"answer_score": 80},
        }]
        with patch("app.tutor.viva_engine._generate_json", return_value=result):
            report = evaluate_viva(
                concept="AVL rotations",
                context="Rotations restore AVL height balance.",
                conversation=conversation,
            )

        self.assertEqual(report["score"], 69)
        self.assertEqual(report["grade"], "C")
        self.assertEqual(
            sum(item["weight"] for item in report["criteria"].values()),
            100,
        )
        self.assertEqual(
            sum(item["marks"] for item in report["criteria"].values()),
            69,
        )
        self.assertEqual(report["answer_evaluations"][0]["answer"], conversation[0]["answer"])
