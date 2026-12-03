from django.utils import timezone
from django.db.models import Avg, Count
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import LearningSession, LearningEvent, StudentMastery
from .serializers import LearningSessionSerializer


def get_score(evaluation):
    return float(
        evaluation.get(
            'score',
            evaluation.get('percentage', 0)
        ) or 0
    )


# 1. COMPLETE VOICE SESSION
@api_view(['POST'])
def complete_voice_session(request):

    data = request.data.copy()

    required = [
        'session_id',
        'student_id',
        'concept_id',
        'evaluation'
    ]

    for field in required:
        if not data.get(field):
            return Response(
                {'error': f'{field} is required'},
                status=400
            )

    if not isinstance(data['evaluation'], dict):
        return Response(
            {'error': 'Evaluation must be a JSON object'},
            status=400
        )

    if not data['evaluation']:
        return Response(
            {'error': 'Evaluation cannot be empty'},
            status=400
        )

    data['status'] = 'completed'
    data['completed_at'] = timezone.now()

    serializer = LearningSessionSerializer(data=data)

    if serializer.is_valid():

        session = serializer.save()

        score = get_score(session.evaluation)

        LearningEvent.objects.create(
            student_id=session.student_id,
            concept_id=session.concept_id,
            event_type='voice_session_completed',
            event_data={
                'session_id': session.session_id,
                'score': score
            },
            session=session
        )

        mastery, created = StudentMastery.objects.get_or_create(
            student_id=session.student_id,
            concept_id=session.concept_id
        )

        old_count = mastery.evidence_count

        mastery.mastery_score = (
            (mastery.mastery_score * old_count + score)
            / (old_count + 1)
        )

        mastery.evidence_count = old_count + 1
        mastery.save()

        return Response({
            'message': 'Learning session saved successfully',
            'session': serializer.data
        }, status=201)

    return Response(serializer.errors, status=400)


# 2. LEARNING HISTORY
@api_view(['GET'])
def learning_history(request):

    student_id = request.query_params.get('student_id')

    if not student_id:
        return Response(
            {'error': 'student_id is required'},
            status=400
        )

    sessions = LearningSession.objects.filter(
        student_id=student_id,
        status='completed'
    ).order_by('-completed_at')

    serializer = LearningSessionSerializer(
        sessions,
        many=True
    )

    return Response({
        'student_id': student_id,
        'total_sessions': sessions.count(),
        'history': serializer.data
    })


# 3. COGNITIVE REPLAY
@api_view(['GET'])
def cognitive_replay(request):

    student_id = request.query_params.get('student_id')

    if not student_id:
        return Response(
            {'error': 'student_id is required'},
            status=400
        )

    events = LearningEvent.objects.filter(
        student_id=student_id
    ).order_by('timestamp')

    replay = []

    for event in events:
        replay.append({
            'event_id': event.id,
            'concept_id': event.concept_id,
            'event_type': event.event_type,
            'event_data': event.event_data,
            'timestamp': event.timestamp
        })

    return Response({
        'student_id': student_id,
        'timeline': replay
    })


# 4. LEARNING TWIN / MASTERY
@api_view(['GET'])
def learning_mastery(request):

    student_id = request.query_params.get('student_id')

    if not student_id:
        return Response(
            {'error': 'student_id is required'},
            status=400
        )

    records = StudentMastery.objects.filter(
        student_id=student_id
    )

    result = []

    for record in records:
        result.append({
            'concept_id': record.concept_id,
            'mastery_score': record.mastery_score,
            'evidence_count': record.evidence_count,
            'mastery_status': (
                'Strong' if record.mastery_score >= 80
                else 'Developing' if record.mastery_score >= 60
                else 'Needs Improvement'
            )
        })

    return Response({
        'student_id': student_id,
        'learning_twin': result
    })


# 5. KNOWLEDGE GAP X-RAY
@api_view(['GET'])
def knowledge_gaps(request):

    student_id = request.query_params.get('student_id')

    if not student_id:
        return Response(
            {'error': 'student_id is required'},
            status=400
        )

    sessions = LearningSession.objects.filter(
        student_id=student_id,
        status='completed'
    )

    concepts = {}

    for session in sessions:
        score = get_score(session.evaluation)

        concepts.setdefault(session.concept_id, []).append(score)

    gaps = []

    for concept_id, scores in concepts.items():

        low_scores = [s for s in scores if s < 60]

        # Require repeated evidence before flagging a gap.
        if len(low_scores) >= 2:
            gaps.append({
                'concept_id': concept_id,
                'low_score_count': len(low_scores),
                'average_score': round(
                    sum(scores) / len(scores), 2
                ),
                'recommendation': 'Revise this concept and practise again'
            })

    return Response({
        'student_id': student_id,
        'knowledge_gaps': gaps
    })


# 6. SKILL PASSPORT
@api_view(['GET'])
def skill_passport(request):

    student_id = request.query_params.get('student_id')

    if not student_id:
        return Response(
            {'error': 'student_id is required'},
            status=400
        )

    records = StudentMastery.objects.filter(
        student_id=student_id,
        mastery_score__gte=70,
        evidence_count__gte=2
    )

    passport = []

    for record in records:
        passport.append({
            'concept_id': record.concept_id,
            'skill_name': record.concept_id,
            'mastery_score': record.mastery_score,
            'evidence_count': record.evidence_count,
            'verification_status': 'Evidence verified'
        })

    return Response({
        'student_id': student_id,
        'skills': passport
    })


# 7. FACULTY ANALYTICS
@api_view(['GET'])
def faculty_analytics(request):

    total_students = LearningSession.objects.filter(
        status='completed'
    ).values('student_id').distinct().count()

    total_sessions = LearningSession.objects.filter(
        status='completed'
    ).count()

    total_events = LearningEvent.objects.count()

    average_mastery = StudentMastery.objects.aggregate(
        average=Avg('mastery_score')
    )['average'] or 0

    return Response({
        'total_students': total_students,
        'completed_sessions': total_sessions,
        'total_learning_events': total_events,
        'average_mastery': round(average_mastery, 2)
    })