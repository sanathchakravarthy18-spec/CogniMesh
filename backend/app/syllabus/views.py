from rest_framework import generics
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.exceptions import ValidationError

from .models import Syllabus, Module, Concept, ConceptPrerequisite
from .serializers import SyllabusSerializer, ConceptPrerequisiteSerializer, ConceptSerializer
from .pdf_extractor import extract_pdf_text
from .concept_builder import build_modules


class SyllabusUploadView(generics.CreateAPIView):
    queryset = Syllabus.objects.all()
    serializer_class = SyllabusSerializer
    parser_classes = [MultiPartParser, FormParser]

    def perform_create(self, serializer):
        syllabus = serializer.save()

        try:
            extracted_text = extract_pdf_text(syllabus.pdf_file.path)
            syllabus.extracted_text = extracted_text

            modules_data = build_modules(extracted_text)

            if not modules_data:
                raise ValidationError(
                    "No concepts could be extracted. Upload a text-readable PDF with a module/unit heading or topic bullets."
                )

            # A new upload represents the active syllabus, so remove older
            # syllabus and concept records to prevent demo or stale data.
            Syllabus.objects.exclude(pk=syllabus.pk).delete()

            for module_data in modules_data:
                module, created = Module.objects.update_or_create(
                    syllabus=syllabus,
                    module_number=module_data["module_number"],
                    defaults={
                        "title": module_data["title"]
                    }
                )

                for topic in module_data["topics"]:
                    Concept.objects.get_or_create(
                        module=module,
                        title=topic
                    )

            syllabus.status = "processed"
            syllabus.save(
                update_fields=["extracted_text", "status"]
            )

        except Exception as error:
            syllabus.status = "failed"
            syllabus.save(update_fields=["status"])
            if isinstance(error, ValidationError):
                raise
            raise ValidationError(str(error))


class ConceptPrerequisiteView(generics.ListCreateAPIView):
    queryset = ConceptPrerequisite.objects.all()
    serializer_class = ConceptPrerequisiteSerializer

class ConceptListView(generics.ListAPIView):
    queryset = Concept.objects.all()
    serializer_class = ConceptSerializer

class ConceptGraphView(generics.ListAPIView):
    queryset = ConceptPrerequisite.objects.select_related(
        "prerequisite", "concept"
    )
    serializer_class = ConceptPrerequisiteSerializer