from rest_framework import serializers
from .models import Syllabus, Module, Concept
from .models import ConceptPrerequisite


class ConceptSerializer(serializers.ModelSerializer):
    class Meta:
        model = Concept
        fields = "__all__"
        
class ConceptPrerequisiteSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConceptPrerequisite
        fields = "__all__"

class ModuleSerializer(serializers.ModelSerializer):
    concepts = ConceptSerializer(many=True, read_only=True)

    class Meta:
        model = Module
        fields = "__all__"


class SyllabusSerializer(serializers.ModelSerializer):
    modules = ModuleSerializer(many=True, read_only=True)

    class Meta:
        model = Syllabus
        fields = "__all__"

    def validate_pdf_file(self, value):
        if not value.name.lower().endswith(".pdf"):
            raise serializers.ValidationError("Only PDF files are allowed.")

        if value.content_type != "application/pdf":
            raise serializers.ValidationError("Invalid PDF file.")

        return value