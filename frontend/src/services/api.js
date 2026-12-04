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

export async function generateAssessment(
  concept,
  difficulty = 'easy',
  { studentId, attemptId } = {}
) {
  if (!concept?.concept_id || !studentId || !attemptId) {
    throw new Error('Select a syllabus concept first.');
  }

  const response = await fetch(`${API_BASE}/api/tutor/assessment/generate/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      student_id: studentId,
      concept_id: concept.concept_id,
      attempt_id: attemptId,
      concept: concept.title,
      learner_level: 'beginner',
      difficulty,
      num_questions: 3,
    }),
  });

  return readJson(response, 'Assessment generation failed');
}

export async function evaluateAssessment(attemptId, question, studentAnswer, studentId) {
  if (!attemptId || !question?.question_number || !studentId) {
    throw new Error('Assessment attempt or question is missing.');
  }

  const response = await fetch(`${API_BASE}/api/tutor/assessment/evaluate/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      student_id: studentId,
      attempt_id: attemptId,
      question_number: question.question_number,
      student_answer: studentAnswer,
      learner_level: 'beginner',
    }),
  });

  return readJson(response, 'Answer evaluation failed');
}

export async function trackAssessmentIntegrityEvent({
  studentId,
  conceptId,
  attemptId,
  eventType,
}) {
  const response = await fetch(`${API_BASE}/api/tutor/assessment/integrity-event/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      student_id: studentId,
      concept_id: conceptId,
      attempt_id: attemptId,
      event_type: eventType,
    }),
  });
  return readJson(response, 'Unable to save assessment integrity event');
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

export async function evaluateTeachBack({
  conceptId,
  concept,
  referenceExplanation,
  studentAnswer,
  originalQuestion = '',
  language = 'English',
  learningPreference = 'mixed',
  inputMode = 'typed',
}) {
  if (!conceptId || !concept || !studentAnswer?.trim()) {
    throw new Error('Select a taught concept and explain your understanding first.');
  }

  const studentId = localStorage.getItem('cognimesh_student_id') || 'demo-student';
  const response = await fetch(`${API_BASE}/api/tutor/socratic/follow-up/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      evaluation_mode: 'teach_back',
      student_id: studentId,
      concept_id: conceptId,
      concept,
      reference_explanation: referenceExplanation,
      student_answer: studentAnswer,
      original_question: originalQuestion,
      language,
      learning_preference: learningPreference,
      input_mode: inputMode,
    }),
  });

  return readJson(response, 'Teach-back evaluation failed');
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

export async function getGradebookClasses() {
  const response = await fetch(`${API_BASE}/api/faculty/gradebook/classes/`);
  return readJson(response, 'Unable to load classes');
}

export async function createGradebookClass(classData) {
  const response = await fetch(`${API_BASE}/api/faculty/gradebook/classes/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(classData),
  });
  return readJson(response, 'Unable to create class');
}

export async function getGradebookClass(classId) {
  const response = await fetch(
    `${API_BASE}/api/faculty/gradebook/classes/${encodeURIComponent(classId)}/`
  );
  return readJson(response, 'Unable to load class gradebook');
}

export async function addGradebookStudent(classId, student) {
  const response = await fetch(
    `${API_BASE}/api/faculty/gradebook/classes/${encodeURIComponent(classId)}/students/`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(student),
    }
  );
  return readJson(response, 'Unable to add student');
}

export async function createGradebookItem(classId, item) {
  const response = await fetch(
    `${API_BASE}/api/faculty/gradebook/classes/${encodeURIComponent(classId)}/items/`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    }
  );
  return readJson(response, 'Unable to create assessment');
}

export async function saveGradebookGrade(grade) {
  const response = await fetch(`${API_BASE}/api/faculty/gradebook/grades/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(grade),
  });
  return readJson(response, 'Unable to save grade');
}

export async function requestGradeSuggestion(grade) {
  const response = await fetch(`${API_BASE}/api/faculty/gradebook/ai-suggestion/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(grade),
  });
  return readJson(response, 'Unable to get AI grading suggestion');
}

export async function getSkillPassport(studentId) {
  const id = studentId || localStorage.getItem('cognimesh_student_id');
  if (!id) return { skills: [] };
  const response = await fetch(`${API_BASE}/api/passport/?student_id=${encodeURIComponent(id)}`);
  return readJson(response, 'Unable to load skill passport');
}

export async function getVivaTopics() {
  const response = await fetch(`${API_BASE}/api/tutor/viva/topics/`);
  return readJson(response, 'Unable to load viva topics');
}

export async function startViva({ studentId, conceptId, difficulty, durationMinutes }) {
  const response = await fetch(`${API_BASE}/api/tutor/viva/start/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      student_id: studentId,
      concept_id: conceptId,
      difficulty,
      duration_minutes: durationMinutes,
    }),
  });
  return readJson(response, 'Unable to start AI Viva');
}

export async function submitVivaAnswer(sessionId, studentId, answer) {
  const response = await fetch(
    `${API_BASE}/api/tutor/viva/${encodeURIComponent(sessionId)}/answer/`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student_id: studentId, answer }),
    }
  );
  return readJson(response, 'Unable to submit viva answer');
}

export async function endViva(sessionId, studentId) {
  const response = await fetch(
    `${API_BASE}/api/tutor/viva/${encodeURIComponent(sessionId)}/end/`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student_id: studentId }),
    }
  );
  return readJson(response, 'Unable to end AI Viva');
}

export async function getVivaHistory(studentId = localStorage.getItem('cognimesh_student_id')) {
  if (!studentId) return { sessions: [] };
  const response = await fetch(
    `${API_BASE}/api/tutor/viva/history/?student_id=${encodeURIComponent(studentId)}`
  );
  return readJson(response, 'Unable to load viva history');
}

export async function getVivaReport(sessionId, studentId = localStorage.getItem('cognimesh_student_id')) {
  const response = await fetch(
    `${API_BASE}/api/tutor/viva/${encodeURIComponent(sessionId)}/report/?student_id=${encodeURIComponent(studentId || '')}`
  );
  return readJson(response, 'Unable to load viva report');
}