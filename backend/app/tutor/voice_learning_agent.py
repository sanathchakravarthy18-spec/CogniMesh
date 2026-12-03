from app.tutor.tutor_agent import explain_concept


def process_voice_question(
    transcript,
    learner_level="beginner",
    language="English"
):
    if not transcript or not transcript.strip():
        raise ValueError("Please provide a voice transcript.")

    answer = explain_concept(
        concept=transcript.strip(),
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