from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/tutor/", include("app.tutor.urls")),
    path("api/syllabus/", include("syllabus.urls")),
    path("api/", include("intelligence.urls")),
]
