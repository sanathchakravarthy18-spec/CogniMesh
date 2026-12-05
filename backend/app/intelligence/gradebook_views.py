from decimal import Decimal, InvalidOperation

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from app.tutor.assessment_engine import grade_written_submission
from .models import GradeClass, GradeItem, GradebookStudent, StudentGrade


def _class_summary(classroom):
    return {
        "id": classroom.id,
        "name": classroom.name,
        "subject": classroom.subject,
        "term": classroom.term,
        "student_count": classroom.students.count(),
        "item_count": classroom.grade_items.count(),
    }


def _grade_data(grade):
    return {
        "student_id": grade.student.student_id,
        "marks_awarded": (
            str(grade.marks_awarded) if grade.marks_awarded is not None else None
        ),
        "submission_text": grade.submission_text,
        "feedback": grade.feedback,
        "ai_suggested_marks": (
            str(grade.ai_suggested_marks)
            if grade.ai_suggested_marks is not None
            else None
        ),
        "ai_feedback": grade.ai_feedback,
    }


def _required_text(data, field, limit):
    value = data.get(field)
    if not isinstance(value, str) or not value.strip():
        return None, f"{field} is required."
    value = value.strip()
    if len(value) > limit:
        return None, f"{field} must be {limit} characters or fewer."
    return value, None


def _parse_marks(value, *, optional=False):
    if optional and value in (None, ""):
        return None, None
    if isinstance(value, bool):
        return None, "Marks must be a valid number."
    try:
        marks = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        return None, "Marks must be a valid number."
    if not marks.is_finite() or marks < 0:
        return None, "Marks must be a finite, non-negative number."
    try:
        if marks != marks.quantize(Decimal("0.01")):
            return None, "Marks can have at most two decimal places."
    except InvalidOperation:
        return None, "Marks are outside the supported range."
    return marks, None


@api_view(["GET", "POST"])
def gradebook_classes(request):
    if request.method == "GET":
        return Response([
            _class_summary(classroom)
            for classroom in GradeClass.objects.all()
        ])

    name, error = _required_text(request.data, "name", 120)
    if error:
        return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)
    subject, error = _required_text(request.data, "subject", 200)
    if error:
        return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)
    term = request.data.get("term", "")
    if not isinstance(term, str) or len(term.strip()) > 60:
        return Response(
            {"error": "term must be 60 characters or fewer."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    classroom = GradeClass.objects.create(
        name=name,
        subject=subject,
        term=term.strip(),
    )
    return Response(_class_summary(classroom), status=status.HTTP_201_CREATED)


@api_view(["GET"])
def gradebook_class_detail(request, class_id):
    classroom = get_object_or_404(GradeClass, id=class_id)
    students = [
        {
            "student_id": student.student_id,
            "full_name": student.full_name,
        }
        for student in classroom.students.all()
    ]
    items = []
    for item in classroom.grade_items.prefetch_related("grades__student"):
        items.append({
            "id": item.id,
            "title": item.title,
            "max_marks": str(item.max_marks),
            "rubric": item.rubric,
            "grades": [_grade_data(grade) for grade in item.grades.all()],
        })

    return Response({
        **_class_summary(classroom),
        "students": students,
        "items": items,
    })


@api_view(["POST"])
def gradebook_add_student(request, class_id):
    classroom = get_object_or_404(GradeClass, id=class_id)
    student_id, error = _required_text(request.data, "student_id", 100)
    if error:
        return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)
    full_name, error = _required_text(request.data, "full_name", 150)
    if error:
        return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)
    student, created = GradebookStudent.objects.get_or_create(
        classroom=classroom,
        student_id=student_id,
        defaults={"full_name": full_name},
    )
    if not created:
        return Response(
            {"error": "That student ID is already on this class roster."},
            status=status.HTTP_409_CONFLICT,
        )
    return Response(
        {"student_id": student.student_id, "full_name": student.full_name},
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
def gradebook_add_item(request, class_id):
    classroom = get_object_or_404(GradeClass, id=class_id)
    title, error = _required_text(request.data, "title", 160)
    if error:
        return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)
    rubric, error = _required_text(request.data, "rubric", 6000)
    if error:
        return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)
    max_marks, error = _parse_marks(request.data.get("max_marks"))
    if error or max_marks == 0:
        return Response(
            {"error": error or "max_marks must be greater than zero."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if max_marks > Decimal("99999.99"):
        return Response(
            {"error": "max_marks cannot exceed 99999.99."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    item = GradeItem.objects.create(
        classroom=classroom,
        title=title,
        rubric=rubric,
        max_marks=max_marks,
    )
    return Response(
        {
            "id": item.id,
            "title": item.title,
            "max_marks": str(item.max_marks),
            "rubric": item.rubric,
            "grades": [],
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
def gradebook_save_grade(request):
    item_id = request.data.get("grade_item_id")
    if not item_id:
        return Response(
            {"error": "grade_item_id is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    item = get_object_or_404(GradeItem, id=item_id)
    student_id, error = _required_text(request.data, "student_id", 100)
    if error:
        return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)
    student = get_object_or_404(
        GradebookStudent,
        classroom_id=item.classroom_id,
        student_id=student_id,
    )
    marks, error = _parse_marks(request.data.get("marks_awarded"), optional=True)
    if error:
        return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)
    if marks is not None and marks > item.max_marks:
        return Response(
            {"error": "Marks cannot exceed this assessment's maximum."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    submission = request.data.get("submission_text", "")
    feedback = request.data.get("feedback", "")
    if not isinstance(submission, str) or len(submission) > 12000:
        return Response(
            {"error": "submission_text must be 12000 characters or fewer."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not isinstance(feedback, str) or len(feedback) > 6000:
        return Response(
            {"error": "feedback must be 6000 characters or fewer."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    grade, _ = StudentGrade.objects.update_or_create(
        grade_item=item,
        student=student,
        defaults={
            "marks_awarded": marks,
            "submission_text": submission.strip(),
            "feedback": feedback.strip(),
        },
    )
    return Response(_grade_data(grade))


@api_view(["POST"])
def gradebook_ai_suggestion(request):
    item_id = request.data.get("grade_item_id")
    if not item_id:
        return Response(
            {"error": "grade_item_id is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    item = get_object_or_404(GradeItem, id=item_id)
    student_id, error = _required_text(request.data, "student_id", 100)
    if error:
        return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)
    student = get_object_or_404(
        GradebookStudent,
        classroom_id=item.classroom_id,
        student_id=student_id,
    )
    submission, error = _required_text(request.data, "submission_text", 12000)
    if error:
        return Response({"error": error}, status=status.HTTP_400_BAD_REQUEST)

    try:
        suggestion = grade_written_submission(
            assessment_title=item.title,
            rubric=item.rubric,
            submission=submission,
            max_marks=float(item.max_marks),
        )
    except ValueError as error:
        return Response({"error": str(error)}, status=status.HTTP_400_BAD_REQUEST)
    except RuntimeError as error:
        return Response(
            {"error": str(error)},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    grade, _ = StudentGrade.objects.get_or_create(
        grade_item=item,
        student=student,
    )
    grade.submission_text = submission
    grade.ai_suggested_marks = Decimal(str(suggestion["marks_awarded"])).quantize(
        Decimal("0.01")
    )
    grade.ai_feedback = suggestion["feedback"]
    if suggestion["strengths"]:
        grade.ai_feedback += "\n\nStrengths: " + "; ".join(suggestion["strengths"])
    if suggestion["improvements"]:
        grade.ai_feedback += "\n\nAreas to improve: " + "; ".join(suggestion["improvements"])
    grade.save()
    return Response(_grade_data(grade))
