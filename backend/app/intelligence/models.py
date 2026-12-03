from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator


# =====================================================
# 1. LEARNING SESSION MODEL
# Stores student voice-learning sessions
# =====================================================

class LearningSession(models.Model):

    class Status(models.TextChoices):
        IN_PROGRESS = 'in_progress', 'In Progress'
        COMPLETED = 'completed', 'Completed'
        CANCELLED = 'cancelled', 'Cancelled'

    session_id = models.CharField(
        max_length=100,
        unique=True
    )

    student_id = models.CharField(max_length=100, db_index=True)
    concept_id = models.CharField(max_length=100, db_index=True)

    language = models.CharField(max_length=50, default='English')
    input_mode = models.CharField(max_length=50, default='voice')

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.IN_PROGRESS,
        db_index=True
    )

    confirmed_transcript = models.TextField(blank=True)

    tutor_response = models.JSONField(
        default=dict,
        blank=True
    )

    teach_back = models.TextField(blank=True)

    evaluation = models.JSONField(
        default=dict,
        blank=True
    )

    learning_summary = models.TextField(blank=True)

    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['student_id', 'concept_id']),
            models.Index(fields=['status', 'created_at']),
        ]

    def __str__(self):
        return f"{self.student_id} - {self.concept_id} - {self.status}"


# =====================================================
# 2. LEARNING EVENT MODEL
# Records chronological student learning activities
# =====================================================

class LearningEvent(models.Model):

    student_id = models.CharField(max_length=100, db_index=True)
    concept_id = models.CharField(max_length=100, db_index=True)

    event_type = models.CharField(max_length=100)

    event_data = models.JSONField(
        default=dict,
        blank=True
    )

    timestamp = models.DateTimeField(auto_now_add=True)

    session = models.ForeignKey(
        LearningSession,
        on_delete=models.SET_NULL,
        related_name='events',
        null=True,
        blank=True
    )

    class Meta:
        ordering = ['timestamp']
        indexes = [
            models.Index(fields=['student_id', 'timestamp']),
            models.Index(fields=['concept_id', 'timestamp']),
        ]

    def __str__(self):
        return f"{self.student_id} - {self.event_type}"


# =====================================================
# 3. STUDENT MASTERY MODEL
# Tracks student understanding of concepts
# =====================================================

class StudentMastery(models.Model):

    student_id = models.CharField(max_length=100)
    concept_id = models.CharField(max_length=100)

    mastery_score = models.FloatField(
        default=0.0,
        validators=[
            MinValueValidator(0.0),
            MaxValueValidator(100.0)
        ]
    )

    evidence_count = models.PositiveIntegerField(default=0)

    last_updated = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-last_updated']

        constraints = [
            models.UniqueConstraint(
                fields=['student_id', 'concept_id'],
                name='unique_student_concept_mastery'
            ),
        ]

        indexes = [
            models.Index(fields=['student_id', 'concept_id']),
        ]

    def __str__(self):
        return (
            f"{self.student_id} - "
            f"{self.concept_id} - "
            f"{self.mastery_score}%"
        )