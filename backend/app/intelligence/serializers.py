from rest_framework import serializers
from .models import LearningSession


class LearningSessionSerializer(serializers.ModelSerializer):

    class Meta:
        model = LearningSession
        fields = '__all__'
        read_only_fields = [
            'id',
            'created_at',
            'updated_at',
        ]

    def validate_session_id(self, value):
        if not value.strip():
            raise serializers.ValidationError(
                "Session ID cannot be empty."
            )
        return value

    def validate_student_id(self, value):
        if not value.strip():
            raise serializers.ValidationError(
                "Student ID cannot be empty."
            )
        return value

    def validate_concept_id(self, value):
        if not value.strip():
            raise serializers.ValidationError(
                "Concept ID cannot be empty."
            )
        return value

    def validate(self, data):
        status = data.get('status', 'in_progress')

        if status == 'completed':
            if not data.get('completed_at'):
                raise serializers.ValidationError({
                    'completed_at':
                    'Completion timestamp is required.'
                })

            if not data.get('evaluation'):
                raise serializers.ValidationError({
                    'evaluation':
                    'Evaluation evidence is required.'
                })

        return data