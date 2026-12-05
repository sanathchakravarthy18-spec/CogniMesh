const API_BASE = 'http://127.0.0.1:8000';
const LEARNER_ID_STORAGE_KEY = 'cognimesh_learner_id';
const STUDENT_ID_STORAGE_KEY = 'cognimesh_student_id';
const ACTIVE_CONCEPTS_STORAGE_KEY = 'cognimesh_active_concepts';

const SAMPLE_CONCEPTS = [
  {
    concept_id: 'DSA-M1-C01',
    title: 'Recursion & Call Stack',
    module: 'Module 1: Foundations',
    description: 'Understanding base cases, recursive frames, and stack memory growth.',
    prerequisite_ids: [],
    co_tags: ['CO1'],
    po_tags: ['PO1'],
    status: 'mastered',
  },
  {
    concept_id: 'DSA-M2-C01',
    title: 'Binary Search Tree Insertion',
    module: 'Module 2: Trees',
    description: 'Maintaining BST invariant while inserting nodes.',
    prerequisite_ids: ['DSA-M1-C01'],
    co_tags: ['CO2'],
    po_tags: ['PO2'],
    status: 'mastered',
  },
];

async function readJson(response, fallbackMessage) {
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${fallbackMessage} (${response.status}): ${text}`);
  }
  return response.json();
}

export function getOrCreateLearnerId() {
  let learnerId =
    localStorage.getItem(STUDENT_ID_STORAGE_KEY) ||
    localStorage.getItem(LEARNER_ID_STORAGE_KEY);
  if (!learnerId) {
    learnerId =
      globalThis.crypto?.randomUUID?.() ||
      `learner-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  localStorage.setItem(STUDENT_ID_STORAGE_KEY, learnerId);
  localStorage.setItem(LEARNER_ID_STORAGE_KEY, learnerId);
  return learnerId;
}

export function saveActiveConcepts(concepts) {
  if (Array.isArray(concepts) && concepts.length) {
    localStorage.setItem(ACTIVE_CONCEPTS_STORAGE_KEY, JSON.stringify(concepts));
  }
}

async function extractTextFromPdf(file) {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) pages.push(text);
  }
  return pages.join('\n');
}

async function extractTextFromPptx(file) {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slideNames = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const parser = new DOMParser();
  const chunks = [];
  for (const slideName of slideNames) {
    const xmlText = await zip.files[slideName].async('string');
    const xml = parser.parseFromString(xmlText, 'application/xml');
    const text = Array.from(xml.getElementsByTagNameNS('*', 't'))
      .map((node) => node.textContent?.trim())
      .filter(Boolean)
      .join(' ')
      .trim();
    if (text) chunks.push(text);
  }
  return chunks.join('\n');
}

function buildConceptsFromText(rawText, filename) {
  const prefix =
    filename.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() ||
    'DECK';
  const topics = rawText
    .split(/[\r\n]+|[.!?]+(?=\s|$)/)
    .map((line) => line.replace(/^[\s•\-*#\d.)]+/, '').trim())
    .filter((line) => line.length >= 8 && line.length <= 120);
  const unique = [];
  for (const topic of topics) {
    if (!unique.some((item) => item.toLowerCase() === topic.toLowerCase())) {
      unique.push(topic);
    }
    if (unique.length >= 6) break;
  }
  if (!unique.length) return null;
  return unique.map((topic, index) => ({
    concept_id: `${prefix}-M1-C0${index + 1}`,
    title: topic,
    module: `Extracted from ${filename}`,
    description: topic,
    prerequisite_ids: index > 0 ? [`${prefix}-M1-C0${index}`] : [],
    co_tags: [`CO${Math.min(4, Math.floor(index / 2) + 1)}`],
    po_tags: index % 2 === 0 ? ['PO1', 'PO2'] : ['PO2', 'PO3'],
    status:
      index === 0
        ? 'mastered'
        : index === unique.length - 1
          ? 'in_progress'
          : 'gap_detected',
  }));
}

export async function getConcepts() {
  try {
    const response = await fetch(`${API_BASE}/api/syllabus/concepts/`);
    if (!response.ok) {
      const stored = JSON.parse(
        localStorage.getItem(ACTIVE_CONCEPTS_STORAGE_KEY) || 'null'
      );
      return Array.isArray(stored) && stored.length ? stored : SAMPLE_CONCEPTS;
    }

    const data = await response.json();
    const concepts = Array.isArray(data) ? data : data.results || [];

    const normalized = concepts.map((concept) => ({
      ...concept,
      concept_id: String(concept.concept_id),
      prerequisite_ids: concept.prerequisite_ids || [],
      co_tags: concept.co_tags || [],
      po_tags: concept.po_tags || [],
    }));
    if (normalized.length) saveActiveConcepts(normalized);
    return normalized.length
      ? normalized
      : JSON.parse(localStorage.getItem(ACTIVE_CONCEPTS_STORAGE_KEY) || 'null') || SAMPLE_CONCEPTS;
  } catch {
    const stored = JSON.parse(
      localStorage.getItem(ACTIVE_CONCEPTS_STORAGE_KEY) || 'null'
    );
    return Array.isArray(stored) && stored.length ? stored : SAMPLE_CONCEPTS;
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

export async function getVoiceTutorResponse({
  transcript,
  language,
  conceptId,
  conceptTitle,
  learnerLevel = 'beginner',
}) {
  const response = await fetch(`${API_BASE}/api/tutor/voice/ask/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript,
      concept_id: conceptId,
      concept_title: conceptTitle,
      learner_level: learnerLevel,
      language: language === 'kn-IN' ? 'Kannada' : language === 'hi-IN' ? 'Hindi' : 'English',
    }),
  });

  return readJson(response, 'Voice tutor request failed');
}

export async function generateAssessment(
  concept,
  difficulty = 'easy',
  {
    studentId,
    attemptId,
    learnerLevel = 'beginner',
    numQuestions = 3,
  } = {}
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
      learner_level: learnerLevel,
      difficulty,
      num_questions: numQuestions,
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

export async function generateAdaptiveAssessment({
  studentId,
  conceptId,
  conceptTitle,
  conceptDescription = '',
  prerequisiteConcepts = [],
  learnerLevel = 'beginner',
  difficulty = 'easy',
  numQuestions = 3,
}) {
  const resolvedStudentId = studentId || getOrCreateLearnerId();
  void conceptId;
  void learnerLevel;
  const attemptId =
    globalThis.crypto?.randomUUID?.() ||
    `attempt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const result = await generateAssessment(
    {
      concept_id: conceptId,
      title: conceptTitle,
      description: conceptDescription,
      prerequisite_ids: prerequisiteConcepts,
    },
    difficulty,
    {
      studentId: resolvedStudentId,
      attemptId,
      learnerLevel,
      numQuestions,
    }
  );
  if (!Array.isArray(result.questions) || result.questions.length === 0) {
    throw new Error('The assessment service returned no questions.');
  }
  return {
    ...result,
    progress: result.progress || null,
  };
}

export async function evaluateAssessmentAnswer({
  studentId,
  conceptId,
  question,
  studentAnswer,
  learnerLevel = 'beginner',
}) {
  const resolvedStudentId = studentId || getOrCreateLearnerId();
  void conceptId;
  void learnerLevel;
  const attemptId = question?.attempt_id;
  if (!attemptId) {
    throw new Error('This assessment question does not include an attempt ID.');
  }
  return evaluateAssessment(
    attemptId,
    question,
    studentAnswer,
    resolvedStudentId
  );
}

export async function getSocraticFollowUp({
  concept,
  studentAnswer,
  originalQuestion = '',
}) {
  const response = await fetch(`${API_BASE}/api/tutor/socratic/follow-up/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      concept,
      student_answer: studentAnswer,
      original_question: originalQuestion,
    }),
  });
  return readJson(response, 'Socratic evaluation failed');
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

export async function getReplayEvents(studentId) {
  const resolvedStudentId = studentId || getOrCreateLearnerId();
  try {
    const response = await fetch(
      `${API_BASE}/api/learning/replay/?student_id=${encodeURIComponent(resolvedStudentId)}`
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

export async function completeVoiceSession(payload) {
  const studentId =
    payload?.student_id ||
    payload?.studentId ||
    getOrCreateLearnerId();
  const sessionPayload = {
    session_id: payload?.session_id || payload?.sessionId || `voice-${Date.now()}`,
    student_id: studentId,
    concept_id: payload?.concept_id || payload?.conceptId || 'GENERAL',
    language: payload?.language || payload?.language_code || 'English',
    input_mode: payload?.input_mode || payload?.inputMode || 'text',
    confirmed_transcript:
      payload?.confirmed_transcript || payload?.transcript_text || '',
    tutor_response: payload?.tutor_response || {},
    teach_back: payload?.teach_back || payload?.teach_back_text || '',
    evaluation: payload?.evaluation || {
      score: payload?.score ?? 0,
      summary: payload?.learning_summary || '',
    },
    learning_summary: payload?.learning_summary || '',
  };

  const response = await fetch(`${API_BASE}/api/voice/complete/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sessionPayload),
  });
  return readJson(response, 'Voice session completion failed');
}

export async function uploadSyllabus(file, { forceSample = false } = {}) {
  if (forceSample) {
    saveActiveConcepts(SAMPLE_CONCEPTS);
    return {
      status: 'compiled',
      source: 'demo_sample',
      filename: 'sample_dsa_syllabus.pdf',
      concepts: SAMPLE_CONCEPTS,
    };
  }
  if (!file) {
    throw new Error('Select a syllabus PDF before compiling.');
  }

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.pptx') || lowerName.endsWith('.txt') ||
      lowerName.endsWith('.md') || lowerName.endsWith('.csv')) {
    let extractedText = '';
    try {
      extractedText = lowerName.endsWith('.pptx')
        ? await extractTextFromPptx(file)
        : await file.text();
    } catch (error) {
      console.warn('Local syllabus extraction failed:', error);
    }
    const concepts = buildConceptsFromText(extractedText, file.name);
    if (!concepts?.length) {
      throw new Error('No learning concepts could be extracted from this file.');
    }
    saveActiveConcepts(concepts);
    return {
      status: 'compiled',
      source: 'file_extracted',
      filename: file.name,
      concepts,
    };
  }

  if (!lowerName.endsWith('.pdf')) {
    throw new Error('Supported syllabus formats are PDF, PPTX, TXT, MD, and CSV.');
  }

  const formData = new FormData();
  formData.append('title', file.name.replace(/\.pdf$/i, ''));
  formData.append('pdf_file', file);

  try {
    const response = await fetch(`${API_BASE}/api/syllabus/upload/`, {
      method: 'POST',
      body: formData,
    });
    const data = await readJson(response, 'Syllabus upload failed');
    const concepts = (data.modules || []).flatMap((module) => module.concepts || []);
    if (concepts.length) saveActiveConcepts(concepts);
    return {
      ...data,
      filename: file.name,
      concepts,
    };
  } catch (backendError) {
    try {
      const extractedText = await extractTextFromPdf(file);
      const concepts = buildConceptsFromText(extractedText, file.name);
      if (concepts?.length) {
        saveActiveConcepts(concepts);
        return {
          status: 'compiled_fallback',
          source: 'local_pdf_extraction',
          filename: file.name,
          concepts,
        };
      }
    } catch (localError) {
      console.warn('Local PDF extraction failed:', localError);
    }
    throw backendError;
  }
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
  teachBackText,
  studentId,
  originalQuestion = '',
  language = 'English',
  learningPreference = 'mixed',
  inputMode = 'typed',
}) {
  const explanation = (studentAnswer || teachBackText || '').trim();
  if (!conceptId || !concept || !explanation) {
    throw new Error('Select a taught concept and explain your understanding first.');
  }

  const resolvedStudentId =
    studentId || getOrCreateLearnerId();
  const response = await fetch(`${API_BASE}/api/tutor/socratic/follow-up/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      evaluation_mode: 'teach_back',
      student_id: resolvedStudentId,
      concept_id: conceptId,
      concept,
      reference_explanation: referenceExplanation,
      student_answer: explanation,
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
