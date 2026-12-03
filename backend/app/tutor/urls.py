from django.urls import path
from app.tutor import views

urlpatterns = [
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
        "teach-back/analyze/",
        views.analyze_teach_back,
        name="analyze_teach_back"
    ),
]
