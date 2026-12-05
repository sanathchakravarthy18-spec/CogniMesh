from app.tutor.tutor_agent import explain_concept


def process_voice_question(
    transcript,
    learner_level="beginner",
    language="English",
    concept_id=None,
    concept_title=None,
):
    if not transcript or not transcript.strip():
        raise ValueError("Please provide a voice transcript.")

    concept_context = transcript.strip()
    if concept_title:
        concept_context = (
            f"Concept: {concept_title}. "
            f"Concept ID: {concept_id or 'not provided'}. "
            f"Student question: {transcript.strip()}"
        )

    answer = explain_concept(
        concept=concept_context,
        learner_level=learner_level,
        language=language
    )

    return {
        "success": True,
        "transcript": transcript.strip(),
        "response": answer,
        "learner_level": learner_level,
        "language": language
    }