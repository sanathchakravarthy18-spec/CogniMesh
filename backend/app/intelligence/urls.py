from django.urls import path
from app.intelligence import views

urlpatterns = [
    path("voice/complete/", views.complete_voice_session, name="voice-complete"),
    path("learning/history/", views.learning_history, name="learning-history"),
    path("learning/replay/", views.learning_replay, name="learning-replay"),
    path("learning/mastery/", views.learning_mastery, name="learning-mastery"),
    path("learning/gaps/", views.learning_gaps, name="learning-gaps"),
    path("passport/", views.skill_passport, name="skill-passport"),
    path("faculty/analytics/", views.faculty_analytics, name="faculty-analytics"),
]
