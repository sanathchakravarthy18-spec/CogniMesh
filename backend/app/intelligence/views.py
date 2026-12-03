from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from app.intelligence.cognitive_replay import build_cognitive_replay
from app.intelligence.knowledge_gap import get_student_knowledge_gaps, record_gap_evidence
from app.intelligence.learning_events import record_learning_event
from app.intelligence.learning_twin import build_learning_twin
from app.intelligence.mastery_tracker import record_evidence_and_update_mastery
from app.intelligence.models import (
    AssessmentAttempt,
    KnowledgeGapSignal,
    LearningEvent,
    MasteryRecord,
    VoiceLearningSession,
)
from app.intelligence.skill_passport import issue_or_update_skill_passports, list_skill_passports


@api_view(["POST"])
def complete_voice_session(request):
    data = request.data if isinstance(request.data, dict) else {}
    student_id = str(data.get("student_id", "")).strip()
    concept_id = str(data.get("concept_id", "")).strip()
    req_status = str(data.get("status", "completed")).strip().lower()

    if not student_id or not concept_id:
        return Response(
            {"error": "student_id and concept_id are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Cancelled sessions must never be marked completed or create mastery evidence
    if req_status == VoiceLearningSession.Status.CANCELLED:
        session = VoiceLearningSession.objects.create(
            student_id=student_id,
            concept_id=concept_id,
            language_code=str(data.get("language_code", "en")).strip() or "en",
            input_mode=str(data.get("input_mode", VoiceLearningSession.InputMode.TYPED)).strip()
            or VoiceLearningSession.InputMode.TYPED,
            status=VoiceLearningSession.Status.CANCELLED,
            transcript_text=str(data.get("transcript_text", data.get("transcript", ""))).strip(),
            transcript_confirmed=bool(data.get("transcript_confirmed", False)),
            learning_summary=str(data.get("learning_summary", "Session cancelled by learner.")).strip(),
        )
        record_learning_event(
            student_id=student_id,
            concept_id=concept_id,
            event_type=LearningEvent.EventType.VOICE_SESSION_CANCELLED,
            source_module="intelligence.voice_complete",
            details={"session_id": str(session.session_id), "status": session.status},
        )
        return Response(
            {
                "session_id": str(session.session_id),
                "student_id": session.student_id,
                "concept_id": session.concept_id,
                "status": session.status,
                "saved_as_completed": False,
            },
            status=status.HTTP_200_OK,
        )

    transcript_text = str(data.get("transcript_text", data.get("transcript", ""))).strip()
    tutor_response = data.get("tutor_response_json", data.get("tutor_response", {}))
    teach_back_text = str(data.get("teach_back_text", data.get("teach_back", ""))).strip()
    evaluation = data.get("evaluation_json", data.get("evaluation", {}))
    learning_summary = str(data.get("learning_summary", "")).strip()

    if not transcript_text:
        return Response(
            {"error": "transcript_text is required to complete a voice learning session."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not learning_summary:
        learning_summary = f"Completed learning conversation on {concept_id}: {teach_back_text or transcript_text[:120]}"

    now = timezone.now()
    input_mode = str(data.get("input_mode", VoiceLearningSession.InputMode.VOICE)).strip().lower()
    if input_mode not in {m.value for m in VoiceLearningSession.InputMode}:
        input_mode = VoiceLearningSession.InputMode.MIXED

    session = VoiceLearningSession.objects.create(
        student_id=student_id,
        concept_id=concept_id,
        language_code=str(data.get("language_code", "en")).strip() or "en",
        input_mode=input_mode,
        status=VoiceLearningSession.Status.COMPLETED,
        transcript_text=transcript_text,
        transcript_confirmed=bool(data.get("transcript_confirmed", True)),
        tutor_response_json=tutor_response if isinstance(tutor_response, dict) else {"text": str(tutor_response)},
        teach_back_text=teach_back_text,
        evaluation_json=evaluation if isinstance(evaluation, dict) else {"summary": str(evaluation)},
        learning_summary=learning_summary,
        started_at=now,
        completed_at=now,
    )

    record_learning_event(
        student_id=student_id,
        concept_id=concept_id,
        event_type=LearningEvent.EventType.VOICE_SESSION_COMPLETED,
        source_module="intelligence.voice_complete",
        details={
            "session_id": str(session.session_id),
            "language_code": session.language_code,
            "input_mode": session.input_mode,
            "transcript_confirmed": session.transcript_confirmed,
            "teach_back_text": session.teach_back_text,
            "learning_summary": session.learning_summary,
        },
        created_at=now,
    )

    eval_dict = evaluation if isinstance(evaluation, dict) else {}
    score = float(eval_dict.get("score", 0.7 if teach_back_text else 0.55))
    misconception = str(eval_dict.get("possible_misconception", "")).strip()
    if misconception:
        record_gap_evidence(
            student_id=student_id,
            concept_id=concept_id,
            misconception_tag=str(eval_dict.get("misconception_tag", "teach_back_gap")).strip(),
            description=misconception,
            evidence_ref=f"voice_session:{session.session_id}",
        )

    mastery = record_evidence_and_update_mastery(
        student_id=student_id,
        concept_id=concept_id,
        evidence_score=score,
        evidence_type="voice_learning_session",
        summary=learning_summary,
        has_weakness=bool(misconception),
        corroborates_existing=bool(teach_back_text),
    )

    return Response(
        {
            "session_id": str(session.session_id),
            "student_id": session.student_id,
            "concept_id": session.concept_id,
            "status": session.status,
            "learning_summary": session.learning_summary,
            "completed_at": session.completed_at.isoformat() if session.completed_at else None,
            "mastery_status": mastery.mastery_status,
            "mastery_score": mastery.mastery_score,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET"])
def learning_history(request):
    student_id = str(request.query_params.get("student_id", "")).strip()
    if not student_id:
        return Response({"error": "student_id query param is required."}, status=status.HTTP_400_BAD_REQUEST)

    concept_id = str(request.query_params.get("concept_id", "")).strip() or None
    sessions_qs = VoiceLearningSession.objects.filter(
        student_id=student_id,
        status=VoiceLearningSession.Status.COMPLETED,
    )
    attempts_qs = AssessmentAttempt.objects.filter(student_id=student_id)
    if concept_id:
        sessions_qs = sessions_qs.filter(concept_id=concept_id)
        attempts_qs = attempts_qs.filter(concept_id=concept_id)

    sessions = [
        {
            "session_id": str(s.session_id),
            "concept_id": s.concept_id,
            "language_code": s.language_code,
            "input_mode": s.input_mode,
            "transcript_text": s.transcript_text,
            "transcript_confirmed": s.transcript_confirmed,
            "teach_back_text": s.teach_back_text,
            "learning_summary": s.learning_summary,
            "completed_at": s.completed_at.isoformat() if s.completed_at else None,
        }
        for s in sessions_qs[:50]
    ]

    attempts = [
        {
            "attempt_id": str(a.attempt_id),
            "question_id": a.question_id,
            "concept_id": a.concept_id,
            "answer": a.answer,
            "is_correct": a.is_correct,
            "score": a.score,
            "created_at": a.created_at.isoformat(),
        }
        for a in attempts_qs[:50]
    ]

    return Response(
        {
            "student_id": student_id,
            "concept_id": concept_id,
            "completed_voice_sessions": sessions,
            "assessment_attempts": attempts,
        }
    )


@api_view(["GET"])
def learning_replay(request):
    student_id = str(request.query_params.get("student_id", "")).strip()
    if not student_id:
        return Response({"error": "student_id query param is required."}, status=status.HTTP_400_BAD_REQUEST)

    concept_id = str(request.query_params.get("concept_id", "")).strip() or None
    payload = build_cognitive_replay(student_id=student_id, concept_id=concept_id)
    return Response(payload)


@api_view(["GET"])
def learning_mastery(request):
    student_id = str(request.query_params.get("student_id", "")).strip()
    if not student_id:
        return Response({"error": "student_id query param is required."}, status=status.HTTP_400_BAD_REQUEST)

    twin = build_learning_twin(student_id=student_id)
    return Response(twin)


@api_view(["GET"])
def learning_gaps(request):
    student_id = str(request.query_params.get("student_id", "")).strip()
    if not student_id:
        return Response({"error": "student_id query param is required."}, status=status.HTTP_400_BAD_REQUEST)

    concept_id = str(request.query_params.get("concept_id", "")).strip() or None
    corroborated_only = str(request.query_params.get("corroborated_only", "false")).lower() in ("true", "1", "yes")
    gaps = get_student_knowledge_gaps(
        student_id=student_id,
        concept_id=concept_id,
        corroborated_only=corroborated_only,
    )
    return Response({"student_id": student_id, "gaps": gaps})


@api_view(["GET", "POST"])
def skill_passport(request):
    student_id = str(
        request.query_params.get("student_id") or (request.data.get("student_id") if isinstance(request.data, dict) else "")
    ).strip()
    if not student_id:
        return Response({"error": "student_id is required."}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == "POST":
        skill_name = str(request.data.get("skill_name", "")).strip() or None
        passports = issue_or_update_skill_passports(student_id=student_id, skill_name=skill_name)
    else:
        passports = list_skill_passports(student_id=student_id)

    return Response({"student_id": student_id, "passports": passports})


@api_view(["GET"])
def faculty_analytics(request):
    mastery_rows = list(MasteryRecord.objects.all())
    gap_rows = list(KnowledgeGapSignal.objects.filter(resolved=False))
    completed_sessions_count = VoiceLearningSession.objects.filter(
        status=VoiceLearningSession.Status.COMPLETED
    ).count()

    concept_stats: dict[str, dict] = {}
    students = set()
    for m in mastery_rows:
        students.add(m.student_id)
        entry = concept_stats.setdefault(
            m.concept_id,
            {"concept_id": m.concept_id, "learner_count": 0, "score_sum": 0.0, "mastered_count": 0},
        )
        entry["learner_count"] += 1
        entry["score_sum"] += m.mastery_score
        if m.mastery_status == MasteryRecord.MasteryStatus.MASTERED:
            entry["mastered_count"] += 1

    concept_breakdown = []
    for cid, st in sorted(concept_stats.items()):
        concept_breakdown.append(
            {
                "concept_id": cid,
                "learner_count": st["learner_count"],
                "average_mastery": round(st["score_sum"] / st["learner_count"], 4) if st["learner_count"] else 0.0,
                "mastered_count": st["mastered_count"],
            }
        )

    corroborated_gaps = [
        {
            "gap_id": str(g.gap_id),
            "student_id": g.student_id,
            "concept_id": g.concept_id,
            "misconception_tag": g.misconception_tag,
            "description": g.description,
            "evidence_count": g.evidence_count,
            "is_corroborated": g.is_corroborated,
        }
        for g in gap_rows
        if g.is_corroborated
    ]

    return Response(
        {
            "total_learners": len(students),
            "completed_voice_sessions": completed_sessions_count,
            "active_knowledge_gaps": len(gap_rows),
            "corroborated_gaps_count": len(corroborated_gaps),
            "concept_breakdown": concept_breakdown,
            "corroborated_gaps": corroborated_gaps,
        }
    )
