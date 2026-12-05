from django.urls import path
from . import views
from . import gradebook_views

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

    path(
        'faculty/gradebook/classes/',
        gradebook_views.gradebook_classes,
        name='faculty-gradebook-classes',
    ),

    path(
        'faculty/gradebook/classes/<int:class_id>/',
        gradebook_views.gradebook_class_detail,
        name='faculty-gradebook-class-detail',
    ),

    path(
        'faculty/gradebook/classes/<int:class_id>/students/',
        gradebook_views.gradebook_add_student,
        name='faculty-gradebook-add-student',
    ),

    path(
        'faculty/gradebook/classes/<int:class_id>/items/',
        gradebook_views.gradebook_add_item,
        name='faculty-gradebook-add-item',
    ),

    path(
        'faculty/gradebook/grades/',
        gradebook_views.gradebook_save_grade,
        name='faculty-gradebook-save-grade',
    ),

    path(
        'faculty/gradebook/ai-suggestion/',
        gradebook_views.gradebook_ai_suggestion,
        name='faculty-gradebook-ai-suggestion',
    ),

]