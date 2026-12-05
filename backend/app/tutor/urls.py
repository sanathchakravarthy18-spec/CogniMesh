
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
        "voice/ask/",
        views.voice_learning,
        name="voice_learning"
    ),
    path(
        "socratic/follow-up/",
        views.socratic_follow_up,
        name="socratic_follow_up"
    ),
]
