
import uuid
from django.db import models
from django.core.exceptions import ValidationError

from .graph_validator import validate_concept_graph
class Syllabus(models.Model):
    title = models.CharField(max_length=255)
    pdf_file = models.FileField(upload_to="syllabi/")
    extracted_text = models.TextField(blank=True)
    status = models.CharField(max_length=30, default="uploaded")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title


class Module(models.Model):
    syllabus = models.ForeignKey(
        Syllabus,
        on_delete=models.CASCADE,
        related_name="modules"
    )
    module_number = models.PositiveIntegerField()
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["module_number"]
        unique_together = ("syllabus", "module_number")

    def __str__(self):
        return f"Module {self.module_number}: {self.title}"


class Concept(models.Model):
    concept_id = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False
    )
    module = models.ForeignKey(
        Module,
        on_delete=models.CASCADE,
        related_name="concepts"
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    co_tags = models.JSONField(default=list, blank=True)
    po_tags = models.JSONField(default=list, blank=True)

    def __str__(self):
        return self.title


class ConceptPrerequisite(models.Model):
    prerequisite = models.ForeignKey(
        Concept,
        on_delete=models.CASCADE,
        related_name="required_by"
    )
    concept = models.ForeignKey(
        Concept,
        on_delete=models.CASCADE,
        related_name="prerequisites"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["prerequisite", "concept"],
                name="unique_concept_prerequisite"
            )
        ]

    def __str__(self):
        return f"{self.prerequisite} -> {self.concept}"
    def clean(self):
        super().clean()

        concept_ids = list(
            Concept.objects.values_list("concept_id", flat=True)
        )

        relationships = list(
            ConceptPrerequisite.objects.exclude(
                pk=self.pk
            ).values_list(
                "prerequisite__concept_id",
                "concept__concept_id"
            )
        )

        relationships.append((
            self.prerequisite.concept_id,
            self.concept.concept_id
        ))

        try:
            validate_concept_graph(
                concept_ids,
                relationships
            )
        except ValueError as error:
            raise ValidationError(str(error))

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)