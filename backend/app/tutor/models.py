import uuid

from django.db import models

from app.syllabus.models import Concept


class VivaSession(models.Model):
    class Status(models.TextChoices):
        IN_PROGRESS = "in_progress", "In progress"
        COMPLETED = "completed", "Completed"

    class Difficulty(models.TextChoices):
        BEGINNER = "Beginner", "Beginner"
        INTERMEDIATE = "Intermediate", "Intermediate"
        ADVANCED = "Advanced", "Advanced"

    session_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    student_id = models.CharField(max_length=100, db_index=True)
    concept = models.ForeignKey(
        Concept,
        on_delete=models.SET_NULL,
        related_name="viva_sessions",
        null=True,
        blank=True,
    )
    subject_title = models.CharField(max_length=255)
    module_title = models.CharField(max_length=255, blank=True)
    concept_title = models.CharField(max_length=255)
    source_context = models.TextField(blank=True)
    difficulty = models.CharField(
        max_length=20,
        choices=Difficulty.choices,
        default=Difficulty.BEGINNER,
    )
    duration_minutes = models.PositiveSmallIntegerField()
    conversation = models.JSONField(default=list, blank=True)
    report = models.JSONField(default=dict, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.IN_PROGRESS,
        db_index=True,
    )
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at"]
        indexes = [
            models.Index(
                fields=["student_id", "started_at"],
                name="tutor_viva_student_started_idx",
            )
        ]

    def __str__(self):
        return f"{self.student_id} - {self.concept_title} - {self.status}"


class AssessmentAttempt(models.Model):
    class Status(models.TextChoices):
        IN_PROGRESS = "in_progress", "In progress"
        COMPLETED = "completed", "Completed"

    attempt_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    student_id = models.CharField(max_length=100, db_index=True)
    concept_id = models.CharField(max_length=100, db_index=True)
    concept_title = models.CharField(max_length=255)
    difficulty = models.CharField(max_length=20)
    questions = models.JSONField(default=list)
    evaluations = models.JSONField(default=dict, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.IN_PROGRESS,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["student_id", "created_at"],
                name="tutor_assess_student_idx",
            )
        ]

    def __str__(self):
        return f"{self.student_id} - {self.concept_title} - {self.status}"
