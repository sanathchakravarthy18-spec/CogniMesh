
from rest_framework import generics
from rest_framework.parsers import MultiPartParser, FormParser
from .models import Syllabus
from .serializers import SyllabusSerializer


class SyllabusUploadView(generics.CreateAPIView):
    queryset = Syllabus.objects.all()
    serializer_class = SyllabusSerializer
    parser_classes = [MultiPartParser, FormParser]
