
from django.contrib import admin
from django.urls import include, path
from django.shortcuts import redirect


def frontend(request):
    return redirect("http://127.0.0.1:5173/")


urlpatterns = [
    path("", frontend, name="frontend"),
    path("admin/", admin.site.urls),
    path("api/syllabus/", include("syllabus.urls")),
    path("api/tutor/", include("app.tutor.urls")),
    path("api/", include("intelligence.urls")),
]
