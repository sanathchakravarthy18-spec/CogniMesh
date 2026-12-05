from decimal import Decimal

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


class GradeClass(models.Model):
    name = models.CharField(max_length=120)
    subject = models.CharField(max_length=200)
    term = models.CharField(max_length=60, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name", "id"]

    def __str__(self):
        return f"{self.name} - {self.subject}"


class GradebookStudent(models.Model):
    classroom = models.ForeignKey(
        GradeClass,
        on_delete=models.CASCADE,
        related_name="students",
    )
    student_id = models.CharField(max_length=100)
    full_name = models.CharField(max_length=150)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["full_name", "student_id"]
        constraints = [
            models.UniqueConstraint(
                fields=["classroom", "student_id"],
                name="unique_gradebook_class_student",
            ),
        ]

    def __str__(self):
        return f"{self.full_name} ({self.student_id})"


class GradeItem(models.Model):
    classroom = models.ForeignKey(
        GradeClass,
        on_delete=models.CASCADE,
        related_name="grade_items",
    )
    title = models.CharField(max_length=160)
    max_marks = models.DecimalField(
        max_digits=7,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    rubric = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self):
        return f"{self.title} ({self.classroom.name})"


class StudentGrade(models.Model):
    grade_item = models.ForeignKey(
        GradeItem,
        on_delete=models.CASCADE,
        related_name="grades",
    )
    student = models.ForeignKey(
        GradebookStudent,
        on_delete=models.CASCADE,
        related_name="grades",
    )
    marks_awarded = models.DecimalField(
        max_digits=7,
        decimal_places=2,
        null=True,
        blank=True,
    )
    submission_text = models.TextField(blank=True)
    feedback = models.TextField(blank=True)
    ai_suggested_marks = models.DecimalField(
        max_digits=7,
        decimal_places=2,
        null=True,
        blank=True,
    )
    ai_feedback = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["student__full_name", "student__student_id"]
        constraints = [
            models.UniqueConstraint(
                fields=["grade_item", "student"],
                name="unique_gradebook_item_student",
            ),
        ]

    def __str__(self):
        return f"{self.student.student_id} - {self.grade_item.title}"