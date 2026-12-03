from django.urls import path
from . import views

urlpatterns = [
    path(
        'voice/complete/',
        views.complete_voice_session,
        name='complete_voice_session'
    ),
]