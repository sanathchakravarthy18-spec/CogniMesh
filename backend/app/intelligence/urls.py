from django.urls import path
from . import views

urlpatterns = [

    path(
        'voice/complete/',
        views.complete_voice_session
    ),

    path(
        'learning/history/',
        views.learning_history
    ),

    path(
        'learning/replay/',
        views.cognitive_replay
    ),

    path(
        'learning/mastery/',
        views.learning_mastery
    ),

    path(
        'learning/gaps/',
        views.knowledge_gaps
    ),

    path(
        'passport/',
        views.skill_passport
    ),

    path(
        'faculty/analytics/',
        views.faculty_analytics
    ),

]