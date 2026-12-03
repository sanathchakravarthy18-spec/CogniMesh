from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import LearningSession, LearningEvent
from .serializers import LearningSessionSerializer


@api_view(['POST'])
def complete_voice_session(request):

    data = request.data.copy()

    required_fields = [
        'session_id',
        'student_id',
        'concept_id',
        'evaluation'
    ]

    for field in required_fields:
        if not data.get(field):
            return Response(
                {'error': f'{field} is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

    if not isinstance(data.get('evaluation'), dict):
        return Response(
            {'error': 'Evaluation must be a JSON object.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not data.get('evaluation'):
        return Response(
            {'error': 'Evaluation evidence cannot be empty.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    data['status'] = LearningSession.Status.COMPLETED
    data['completed_at'] = timezone.now()

    serializer = LearningSessionSerializer(data=data)

    if serializer.is_valid():
        session = serializer.save()

        LearningEvent.objects.create(
            student_id=session.student_id,
            concept_id=session.concept_id,
            event_type='voice_session_completed',
            event_data={
                'session_id': session.session_id,
                'evaluation': session.evaluation
            },
            session=session
        )

        return Response(
            {
                'message': 'Voice learning session saved successfully.',
                'session': LearningSessionSerializer(session).data
            },
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )