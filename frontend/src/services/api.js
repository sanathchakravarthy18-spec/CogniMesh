const API_BASE = 'http://127.0.0.1:8000';

async function readJson(response, fallbackMessage) {
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${fallbackMessage} (${response.status}): ${text}`);
  }
  return response.json();
}

export async function getConcepts() {
  try {
    const response = await fetch(`${API_BASE}/api/syllabus/concepts/`);
    if (!response.ok) return [];

    const data = await response.json();
    const concepts = Array.isArray(data) ? data : data.results || [];

    return concepts.map((concept) => ({
      ...concept,
      concept_id: String(concept.concept_id),
      prerequisite_ids: concept.prerequisite_ids || [],
      co_tags: concept.co_tags || [],
      po_tags: concept.po_tags || [],
    }));
  } catch {
    return [];
  }
}

export async function getTutorExplanation(selected) {
  if (!selected) throw new Error('Select a concept first.');

  const response = await fetch(`${API_BASE}/api/tutor/voice/ask/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript: `Explain ${selected.title} with a real-world example and a question to check understanding.`,
      learner_level: 'beginner',
      language: 'English',
    }),
  });

  const data = await readJson(response, 'Tutor request failed');
  const explanation = data.response || data.error || 'No tutor explanation was returned.';

  return {
    explanation,
    example: 'Apply this concept to a practical problem in the selected subject.',
    socratic_question: `Before moving on, explain ${selected.title} in your own words.`,
  };
}

export async function getVoiceTutorResponse({ transcript, language }) {
  const response = await fetch(`${API_BASE}/api/tutor/voice/ask/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript,
      learner_level: 'beginner',
      language: language === 'kn-IN' ? 'Kannada' : language === 'hi-IN' ? 'Hindi' : 'English',
    }),
  });

  return readJson(response, 'Voice tutor request failed');
}

export async function generateAssessment(concept, difficulty = 'easy') {
  if (!concept?.title) {
    throw new Error('Select a syllabus concept first.');
  }

  const response = await fetch(`${API_BASE}/api/tutor/assessment/generate/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      concept: concept.title,
      learner_level: 'beginner',
      difficulty,
      num_questions: 3,
    }),
  });

  return readJson(response, 'Assessment generation failed');
}

export async function evaluateAssessment(question, studentAnswer) {
  const response = await fetch(`${API_BASE}/api/tutor/assessment/evaluate/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      student_answer: studentAnswer,
      learner_level: 'beginner',
    }),
  });

  return readJson(response, 'Answer evaluation failed');
}

export async function getReplayEvents(studentId = 'demo-student') {
  try {
    const response = await fetch(
      `${API_BASE}/api/learning/replay/?student_id=${encodeURIComponent(studentId)}`
    );
    if (!response.ok) return [];

    const data = await response.json();
    return (data.timeline || []).map((event) => ({
      event_id: event.event_id,
      event_type: event.event_type,
      concept_id: event.concept_id,
      concept_title: event.event_data?.concept_title || event.concept_id,
      summary: event.event_data?.summary || event.event_type?.replaceAll('_', ' ') || 'Learning event',
      details: event.event_data?.details || JSON.stringify(event.event_data || {}),
      created_at: event.timestamp,
    }));
  } catch {
    return [];
  }
}

export async function uploadSyllabus(file) {
  if (!file) {
    throw new Error('Select a syllabus PDF before compiling.');
  }

  const formData = new FormData();
  formData.append('title', file.name.replace(/\.pdf$/i, ''));
  formData.append('pdf_file', file);

  const response = await fetch(`${API_BASE}/api/syllabus/upload/`, {
    method: 'POST',
    body: formData,
  });

  const data = await readJson(response, 'Syllabus upload failed');

  return {
    ...data,
    filename: file.name,
    concepts: (data.modules || []).flatMap((module) => module.concepts || []),
  };
}

export async function analyzeTeachBack({ concept, studentAnswer, originalQuestion, language }) {
  if (!studentAnswer?.trim()) {
    throw new Error('Explain your understanding before submitting.');
  }

  const response = await fetch(`${API_BASE}/api/tutor/teach-back/analyze/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      concept,
      student_answer: studentAnswer,
      original_question: originalQuestion,
      language,
    }),
  });

  return readJson(response, 'Teach-back analysis failed');
}

export async function getLearningMastery(studentId) {
  const id = studentId || localStorage.getItem('cognimesh_student_id');
  if (!id) return { learning_twin: [] };
  const response = await fetch(`${API_BASE}/api/learning/mastery/?student_id=${encodeURIComponent(id)}`);
  return readJson(response, 'Unable to load learning mastery');
}

export async function getLearningHistory(studentId) {
  const id = studentId || localStorage.getItem('cognimesh_student_id');
  if (!id) return { history: [], total_sessions: 0 };
  const response = await fetch(`${API_BASE}/api/learning/history/?student_id=${encodeURIComponent(id)}`);
  return readJson(response, 'Unable to load learning history');
}

export async function getKnowledgeGaps(studentId) {
  const id = studentId || localStorage.getItem('cognimesh_student_id');
  if (!id) return { knowledge_gaps: [] };
  const response = await fetch(`${API_BASE}/api/learning/gaps/?student_id=${encodeURIComponent(id)}`);
  return readJson(response, 'Unable to load knowledge gaps');
}

export async function getFacultyAnalytics() {
  const response = await fetch(`${API_BASE}/api/faculty/analytics/`);
  return readJson(response, 'Unable to load faculty analytics');
}

export async function getSkillPassport(studentId) {
  const id = studentId || localStorage.getItem('cognimesh_student_id');
  if (!id) return { skills: [] };
  const response = await fetch(`${API_BASE}/api/passport/?student_id=${encodeURIComponent(id)}`);
  return readJson(response, 'Unable to load skill passport');
}