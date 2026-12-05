from django.urls import path
from app.tutor import views

urlpatterns = [
    path(
        "explain/",
        views.explain_concept,
        name="explain_concept"
    ),
    path(
        "assessment/generate/",
        views.generate_assessment,
        name="generate_assessment"
    ),
    path(
        "assessment/evaluate/",
        views.evaluate_assessment,
        name="evaluate_assessment"
    ),
    path(
        "assessment/integrity-event/",
        views.assessment_integrity_event,
        name="assessment_integrity_event",
    ),
    path(
        "voice/ask/",
        views.voice_learning,
        name="voice_learning"
    ),
    path(
        "teach-back/analyze/",
        views.analyze_teach_back,
        name="analyze_teach_back"
    ),
    path(
        "socratic/follow-up/",
        views.socratic_teach_back,
        name="socratic_teach_back",
    ),
    path("viva/topics/", views.viva_topics, name="viva_topics"),
    path("viva/start/", views.start_viva, name="start_viva"),
    path("viva/history/", views.viva_history, name="viva_history"),
    path("viva/<uuid:session_id>/answer/", views.viva_answer, name="viva_answer"),
    path("viva/<uuid:session_id>/end/", views.end_viva, name="end_viva"),
    path("viva/<uuid:session_id>/report/", views.viva_report, name="viva_report"),
]
