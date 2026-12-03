import uuid
from django.conf import settings
from django.db import models
from django.utils import timezone


class LearningEvent(models.Model):
    class EventType(models.TextChoices):
        TUTOR_EXPLANATION = "tutor_explanation", "Tutor Explanation"
        SOCRATIC_FOLLOWUP = "socratic_followup", "Socratic Follow-Up"
        ASSESSMENT_ATTEMPT = "assessment_attempt", "Assessment Attempt"
        VOICE_SESSION_COMPLETED = "voice_session_completed", "Voice Session Completed"
        VOICE_SESSION_CANCELLED = "voice_session_cancelled", "Voice Session Cancelled"
        MASTERY_UPDATED = "mastery_updated", "Mastery Updated"
        GAP_FLAGGED = "gap_flagged", "Knowledge Gap Flagged"

    event_id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student_id = models.CharField(max_length=128, db_index=True)
    concept_id = models.CharField(max_length=128, db_index=True)
    event_type = models.CharField(max_length=64, choices=EventType.choices, db_index=True)
    source_module = models.CharField(max_length=32, default="intelligence")
    details = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["created_at"]
        indexes = [
            models.Index(fields=["student_id", "created_at"]),
            models.Index(fields=["student_id", "concept_id", "created_at"]),
        ]


class AssessmentAttempt(models.Model):
    attempt_id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    question_id = models.CharField(max_length=128, db_index=True)
    student_id = models.CharField(max_length=128, db_index=True)
    concept_id = models.CharField(max_length=128, db_index=True)
    prompt = models.TextField(blank=True)
    question_type = models.CharField(max_length=64, default="conceptual")
    answer = models.TextField()
    is_correct = models.BooleanField(default=False)
    score = models.FloatField(default=0.0)
    confidence = models.FloatField(null=True, blank=True)
    feedback = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["-created_at"]


class VoiceLearningSession(models.Model):
    class Status(models.TextChoices):
        IDLE = "idle", "Idle"
        SESSION_CREATED = "session_created", "Session Created"
        PERMISSION_PENDING = "permission_pending", "Permission Pending"
        LISTENING = "listening", "Listening"
        TRANSCRIPT_REVIEW = "transcript_review", "Transcript Review"
        TUTOR_RESPONDING = "tutor_responding", "Tutor Responding"
        TEACH_BACK_PENDING = "teach_back_pending", "Teach-Back Pending"
        EVALUATING = "evaluating", "Evaluating"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    class InputMode(models.TextChoices):
        VOICE = "voice", "Voice"
        TYPED = "typed", "Typed"
        MIXED = "mixed", "Mixed"

    session_id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student_id = models.CharField(max_length=128, db_index=True)
    concept_id = models.CharField(max_length=128, db_index=True)
    language_code = models.CharField(max_length=16, default="en")
    input_mode = models.CharField(max_length=16, choices=InputMode.choices, default=InputMode.TYPED)
    status = models.CharField(max_length=32, choices=Status.choices, default=Status.SESSION_CREATED, db_index=True)

    transcript_text = models.TextField(blank=True)
    transcript_confirmed = models.BooleanField(default=False)
    tutor_response_json = models.JSONField(default=dict, blank=True)
    teach_back_text = models.TextField(blank=True)
    evaluation_json = models.JSONField(default=dict, blank=True)
    learning_summary = models.TextField(blank=True)

    started_at = models.DateTimeField(default=timezone.now)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["-created_at"]


class MasteryRecord(models.Model):
    class MasteryStatus(models.TextChoices):
        UNSEEN = "unseen", "Unseen"
        EXPLORING = "exploring", "Exploring"
        DEVELOPING = "developing", "Developing"
        MASTERED = "mastered", "Mastered"
        NEEDS_REINFORCEMENT = "needs_reinforcement", "Needs Reinforcement"

    record_id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student_id = models.CharField(max_length=128, db_index=True)
    concept_id = models.CharField(max_length=128, db_index=True)
    mastery_status = models.CharField(
        max_length=32, choices=MasteryStatus.choices, default=MasteryStatus.EXPLORING
    )
    mastery_score = models.FloatField(default=0.0)
    evidence_count = models.PositiveIntegerField(default=0)
    corroborated_count = models.PositiveIntegerField(default=0)
    last_evidence_summary = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("student_id", "concept_id")


class KnowledgeGapSignal(models.Model):
    gap_id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student_id = models.CharField(max_length=128, db_index=True)
    concept_id = models.CharField(max_length=128, db_index=True)
    misconception_tag = models.CharField(max_length=128, blank=True)
    description = models.TextField()
    evidence_count = models.PositiveIntegerField(default=1)
    is_corroborated = models.BooleanField(default=False)
    evidence_refs = models.JSONField(default=list, blank=True)
    resolved = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_corroborated", "-evidence_count", "-updated_at"]


class SkillPassportRecord(models.Model):
    passport_id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student_id = models.CharField(max_length=128, db_index=True)
    skill_name = models.CharField(max_length=255)
    concept_ids = models.JSONField(default=list, blank=True)
    evidence_summary = models.TextField()
    verification_code = models.CharField(max_length=64, unique=True, default="")
    verification_url = models.URLField(blank=True)
    issued_at = models.DateTimeField(default=timezone.now)

    def save(self, *args, **kwargs):
        if not self.verification_code:
            self.verification_code = uuid.uuid4().hex[:12].upper()
        if not self.verification_url:
            base = getattr(settings, "APP_BASE_URL", "https://cognimesh.local")
            self.verification_url = f"{base.rstrip('/')}/verify/passport/{self.verification_code}"
        super().save(*args, **kwargs)
