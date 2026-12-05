from django.urls import path
from .views import (
    SyllabusUploadView,
    ConceptPrerequisiteView,
    ConceptListView,
    ConceptGraphView,
)

urlpatterns = [
    path("upload/", SyllabusUploadView.as_view(), name="syllabus-upload"),
    path("prerequisites/", ConceptPrerequisiteView.as_view(), name="concept-prerequisites"),
    path("concepts/", ConceptListView.as_view(), name="concept-list"),
    path("graph/", ConceptGraphView.as_view(), name="concept-graph"),
]