import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const GEMINI_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';
const API_BASE = 'http://127.0.0.1:8000';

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
    description: 'Maintaining BST invariant (left < root < right) during insertion and traversal.',
    prerequisite_ids: ['DSA-M1-C01'],
    co_tags: ['CO2'],
    po_tags: ['PO2'],
    status: 'mastered',
  },
  {
    concept_id: 'DSA-M2-C02',
    title: 'BST Deletion (Two-Child Case)',
    module: 'Module 2: Trees',
    description: 'Replacing a deleted node with its inorder successor or predecessor safely.',
    prerequisite_ids: ['DSA-M2-C01'],
    co_tags: ['CO2'],
    po_tags: ['PO2'],
    status: 'gap_detected',
  },
  {
    concept_id: 'DSA-M2-C04',
    title: 'AVL Tree Rotations & Balance Factors',
    module: 'Module 2: Balanced Search Trees',
    description: 'Restoring O(log n) height using LL, RR, LR, and RL rotations.',
    prerequisite_ids: ['DSA-M2-C01', 'DSA-M2-C02'],
    co_tags: ['CO2'],
    po_tags: ['PO2', 'PO3'],
    status: 'in_progress',
  },
];

const LEARNER_ID_STORAGE_KEY = 'cognimesh_learner_id';

// Uses the demo student's ID when one is set, so tutor records and
// learning records belong to the same student.
export function getOrCreateLearnerId() {
  const studentId = localStorage.getItem('cognimesh_student_id')?.trim();
  if (studentId) return studentId;

  let learnerId = localStorage.getItem(LEARNER_ID_STORAGE_KEY);
  if (!learnerId) {
    learnerId =
      globalThis.crypto?.randomUUID?.() ||
      `learner-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(LEARNER_ID_STORAGE_KEY, learnerId);
  }
  return learnerId;
}

async function callGemini(prompt) {
  if (!GEMINI_KEY) return null;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(GEMINI_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
  } catch {
    return null;
  }
}

async function extractTextFromPdf(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const pages = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (pageText) pages.push(pageText);
  }

  return pages.join('\n');
}

async function extractTextFromPptx(file) {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const xmlTargets = Object.keys(zip.files)
    .filter(
      (name) =>
        /^ppt\/slides\/slide\d+\.xml$/i.test(name) ||
        /^ppt\/notesSlides\/notesSlide\d+\.xml$/i.test(name)
    )
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const parser = new DOMParser();
  const chunks = [];

  for (const target of xmlTargets) {
    const xmlStr = await zip.files[target].async('string');
    const doc = parser.parseFromString(xmlStr, 'application/xml');
    const text = Array.from(doc.getElementsByTagNameNS('*', 't'))
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
      .join(' ')
      .trim();
    if (text) chunks.push(text);
  }

  return chunks.join('\n');
}

function buildConceptsFromText(rawText, filename) {
  const prefix =
    filename
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 4)
      .toUpperCase() || 'DECK';

  const sentencesOrChunks = rawText
    .split(/[\r\n]+|[.!?]+(?=\s|$)/)
    .map((l) => l.replace(/^[\s•\-*#\d.)]+/, '').trim())
    .filter((l) => l.length >= 8 && l.length <= 120);

  const uniqueTopics = [];
  for (const line of sentencesOrChunks) {
    if (!uniqueTopics.some((t) => t.toLowerCase() === line.toLowerCase())) {
      uniqueTopics.push(line);
    }
    if (uniqueTopics.length >= 6) break;
  }

  if (!uniqueTopics.length) return null;

  return uniqueTopics.map((topic, idx) => ({
    concept_id: `${prefix}-M1-C0${idx + 1}`,
    title: topic,
    module: `Extracted from ${filename}`,
    description: topic,
    prerequisite_ids: idx > 0 ? [`${prefix}-M1-C0${idx}`] : [],
    co_tags: [`CO${Math.min(4, Math.floor(idx / 2) + 1)}`],
    po_tags: idx % 2 === 0 ? ['PO1', 'PO2'] : ['PO2', 'PO3'],
    status: idx === 0 ? 'mastered' : idx === uniqueTopics.length - 1 ? 'in_progress' : 'gap_detected',
  }));
}

async function generateConceptsWithGemini(extractedText, filename) {
  if (!extractedText.trim()) return null;
  const prefix =
    filename
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 4)
      .toUpperCase() || 'DECK';

  const prompt = `Extract 4 to 6 key learning concepts strictly from the text below in "${filename}".
Return ONLY a valid JSON array (no markdown fences) where each item has:
- "concept_id": string like "${prefix}-M1-C01"
- "title": concise concept title from the text
- "module": short module or slide section name
- "description": 1-sentence summary grounded in the text
- "prerequisite_ids": array of earlier concept_id strings
- "co_tags": array like ["CO1"]
- "po_tags": array like ["PO2"]
- "status": "mastered" | "in_progress" | "gap_detected"

Text:
${extractedText.slice(0, 10000)}`;

  const raw = await callGemini(prompt);
  if (!raw) return null;
  try {
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    return Array.isArray(parsed) && parsed.length ? parsed : null;
  } catch {
    return null;
  }
}

export function saveActiveConcepts(concepts) {
  if (Array.isArray(concepts) && concepts.length) {
    localStorage.setItem('cognimesh_active_concepts', JSON.stringify(concepts));
  }
}

export async function getConcepts() {
  const stored = JSON.parse(localStorage.getItem('cognimesh_active_concepts') || 'null');
  return Array.isArray(stored) && stored.length ? stored : SAMPLE_CONCEPTS;
}

export async function uploadSyllabus(file, { forceSample = false } = {}) {
  if (forceSample || !file) {
    saveActiveConcepts(SAMPLE_CONCEPTS);
    return {
      status: 'compiled',
      source: 'demo_sample',
      filename: 'sample_dsa_syllabus.pdf',
      concepts: SAMPLE_CONCEPTS,
    };
  }

  const lower = file.name.toLowerCase();
  let extractedText = '';

  try {
    if (lower.endsWith('.pdf')) {
      extractedText = await extractTextFromPdf(file);
    } else if (lower.endsWith('.pptx')) {
      extractedText = await extractTextFromPptx(file);
    } else if (
      lower.endsWith('.txt') ||
      lower.endsWith('.md') ||
      lower.endsWith('.csv') ||
      file.type.startsWith('text/')
    ) {
      extractedText = await file.text();
    }
  } catch (err) {
    console.warn('File text extraction failed:', err);
    extractedText = '';
  }

  if (extractedText.trim()) {
    const concepts =
      (await generateConceptsWithGemini(extractedText, file.name)) ||
      buildConceptsFromText(extractedText, file.name);
    if (concepts?.length) {
      saveActiveConcepts(concepts);
      return {
        status: 'compiled',
        source: 'file_extracted',
        filename: file.name,
        concepts,
      };
    }
  }

  const fallbackConcepts = SAMPLE_CONCEPTS.map((c, idx) => ({
    ...c,
    concept_id: `FILE-C0${idx + 1}`,
    module: `Unparsed (${file.name})`,
  }));
  saveActiveConcepts(fallbackConcepts);
  return {
    status: 'compiled_fallback',
    source: 'fallback_unparsed_file',
    filename: file.name,
    concepts: fallbackConcepts,
  };
}

export async function getTutorExplanation(concept) {
  const aiText = await callGemini(
    `Explain "${concept.title}" (${concept.module}: ${concept.description}) clearly for a student. Give a concise explanation, a real-world example, and one Socratic check question.`
  );
  if (aiText) {
    return {
      concept_id: concept.concept_id,
      explanation: aiText,
      example: `Trace ${concept.title} on a small concrete example.`,
      takeaway: `Check prerequisites (${concept.prerequisite_ids?.join(', ') || 'none'}) before applying.`,
      socratic_question: `What edge case in "${concept.title}" breaks first if skipped?`,
    };
  }
  return {
    concept_id: concept.concept_id,
    explanation: `${concept.title} (${concept.module}). ${concept.description}`,
    example: `Walk through ${concept.title} step by step on a small concrete input.`,
    takeaway: `Verify prerequisite (${concept.prerequisite_ids?.[0] || 'core concepts'}) before applying ${concept.title}.`,
    socratic_question: `What edge case in "${concept.title}" fails first if overlooked?`,
  };
}

// ---------------------------------------------------------------------------
// Learning records (Member 4)
// ---------------------------------------------------------------------------

function getStudentId() {
  const studentId = localStorage.getItem('cognimesh_student_id')?.trim();
  if (!studentId) {
    throw new Error('No student ID is set. Use the demo student portal to continue.');
  }
  return studentId;
}

function formatApiError(payload, statusCode) {
  if (typeof payload?.error === 'string') return payload.error;
  if (typeof payload?.detail === 'string') return payload.detail;
  if (payload && typeof payload === 'object') {
    return Object.entries(payload)
      .map(([field, messages]) => {
        const description = Array.isArray(messages)
          ? messages.join(', ')
          : typeof messages === 'string'
            ? messages
            : JSON.stringify(messages);
        return `${field}: ${description}`;
      })
      .join('; ');
  }
  return `Request failed with status ${statusCode}.`;
}

async function requestJson(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error('The backend is unavailable. Check that Django is running and try again.');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The backend returned an invalid response.');
  }

  if (!response.ok) {
    const message = formatApiError(data, response.status);
    if (response.status === 409) {
      throw new Error(`This session was already submitted. ${message}`);
    }
    throw new Error(message);
  }

  return data;
}

function studentEndpoint(path) {
  return `${path}?student_id=${encodeURIComponent(getStudentId())}`;
}

export async function getLearningMastery() {
  const data = await requestJson(studentEndpoint('/api/learning/mastery/'));
  if (!Array.isArray(data?.mastery)) throw new Error('The mastery response has an invalid format.');
  for (const record of data.mastery) {
    if (
      typeof record.concept_id !== 'string' ||
      record.mastery_score === null ||
      record.mastery_score === '' ||
      !Number.isFinite(Number(record.mastery_score)) ||
      Number(record.mastery_score) < 0 ||
      Number(record.mastery_score) > 100 ||
      !Number.isInteger(record.evidence_count) ||
      record.evidence_count < 0
    ) {
      throw new Error('The mastery response contains an invalid record.');
    }
  }
  return data;
}

export async function getLearningHistory() {
  const data = await requestJson(studentEndpoint('/api/learning/history/'));
  if (
    !Array.isArray(data?.history) ||
    !Number.isInteger(data.total_sessions) ||
    data.total_sessions < 0
  ) {
    throw new Error('The learning history response has an invalid format.');
  }
  return data;
}

export async function getKnowledgeGaps() {
  const data = await requestJson(studentEndpoint('/api/learning/gaps/'));
  if (
    !Array.isArray(data?.knowledge_gaps) ||
    data.knowledge_gaps.some((gap) =>
      typeof gap.concept_id !== 'string' ||
      !Number.isInteger(gap.attempts) ||
      !Number.isInteger(gap.low_score_count) ||
      !Number.isFinite(Number(gap.average_score))
    )
  ) {
    throw new Error('The knowledge gaps response has an invalid format.');
  }
  return data;
}

export async function getSkillPassport() {
  const data = await requestJson(studentEndpoint('/api/passport/'));
  if (
    !Array.isArray(data?.skill_passport) ||
    data.skill_passport.some((skill) =>
      typeof skill.concept_id !== 'string' ||
      !Number.isFinite(Number(skill.mastery_score)) ||
      !Number.isInteger(skill.evidence_count) ||
      typeof skill.achievement !== 'string'
    )
  ) {
    throw new Error('The Skill Passport response has an invalid format.');
  }
  return data;
}

export async function getFacultyAnalytics() {
  const data = await requestJson('/api/faculty/analytics/');
  const counts = [
    data?.total_students,
    data?.total_completed_sessions,
    data?.total_learning_events,
  ];
  if (
    counts.some((value) => !Number.isInteger(value) || value < 0) ||
    data?.average_mastery === null ||
    data?.average_mastery === '' ||
    !Number.isFinite(Number(data?.average_mastery)) ||
    Number(data.average_mastery) < 0 ||
    Number(data.average_mastery) > 100
  ) {
    throw new Error('The faculty analytics response has an invalid format.');
  }
  return data;
}

// ---------------------------------------------------------------------------
// AI Tutor, Assessment, Voice and Teach-Back (Member 3, Django backend)
// ---------------------------------------------------------------------------

async function postJsonRequest(path, payload, serviceName) {
  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      `Could not connect to the ${serviceName}. Check that Django is running.`
    );
  }

  const parsedData = await response.json().catch(() => ({}));
  const data = parsedData && typeof parsedData === 'object' ? parsedData : {};

  if (!response.ok) {
    throw new Error(
      data.error ||
        data.detail ||
        `${serviceName} request failed (HTTP ${response.status}).`
    );
  }

  return data;
}

function postAssessmentRequest(path, payload) {
  return postJsonRequest(path, payload, 'assessment service');
}

// ASSESSMENT: Generate questions using this learner's stored performance.
export async function generateAdaptiveAssessment({
  studentId,
  conceptId,
  conceptTitle,
  conceptDescription = '',
  prerequisiteConcepts = [],
  learnerLevel = 'beginner',
  difficulty = 'easy',
  numQuestions = 1,
}) {
  const data = await postAssessmentRequest(
    '/api/tutor/assessment/generate/',
    {
      student_id: studentId,
      concept_id: conceptId,
      concept: conceptTitle,
      concept_title: conceptTitle,
      concept_description: conceptDescription,
      prerequisite_concepts: prerequisiteConcepts,
      learner_level: learnerLevel,
      difficulty,
      num_questions: numQuestions,
    }
  );

  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    throw new Error('The assessment service returned no questions.');
  }

  if (!data.progress?.selected_concept) {
    throw new Error('The assessment service returned no learner progress.');
  }

  return data;
}

// ASSESSMENT: Evaluate an answer and save its adaptive history.
export async function evaluateAssessmentAnswer({
  studentId,
  conceptId,
  question,
  studentAnswer,
  learnerLevel = 'beginner',
}) {
  const data = await postAssessmentRequest(
    '/api/tutor/assessment/evaluate/',
    {
      student_id: studentId,
      concept_id: conceptId,
      question,
      student_answer: studentAnswer,
      learner_level: learnerLevel,
    }
  );

  if (
    !data.misconception_analysis ||
    typeof data.misconception_analysis !== 'object' ||
    Array.isArray(data.misconception_analysis)
  ) {
    throw new Error(
      'The assessment service returned no misconception analysis.'
    );
  }

  return data;
}

// VOICE LEARNING AGENT: Ask the AI Tutor (runs in the Django backend).
export async function getVoiceTutorResponse({
  conceptId,
  conceptTitle,
  transcript,
  language,
  learnerLevel = 'beginner',
}) {
  const languageNames = {
    'en-IN': 'English',
    'kn-IN': 'Kannada',
    'hi-IN': 'Hindi',
  };

  const data = await postJsonRequest(
    '/api/tutor/voice/ask/',
    {
      transcript,
      concept_id: conceptId,
      concept: conceptTitle,
      learner_level: learnerLevel,
      language: languageNames[language] || language || 'English',
    },
    'AI Voice Tutor'
  );

  if (data.success === false) {
    throw new Error(data.error || 'Voice request failed.');
  }

  return data;
}

// TEACH-BACK: Evaluate and persist a text or voice-transcribed explanation.
export async function evaluateTeachBack({
  studentId = getOrCreateLearnerId(),
  conceptId,
  concept,
  referenceExplanation,
  teachBackText,
  inputMode = 'text',
  learnerLevel = 'beginner',
  language = 'English',
}) {
  const data = await postJsonRequest(
    '/api/tutor/socratic/follow-up/',
    {
      evaluation_mode: 'teach_back',
      student_id: studentId,
      concept_id: conceptId,
      concept,
      reference_explanation: referenceExplanation,
      student_answer: teachBackText,
      input_mode: inputMode,
      learner_level: learnerLevel,
      language,
    },
    'Socratic Co-Pilot'
  );

  if (
    !data.evaluation ||
    typeof data.evaluation !== 'object' ||
    Array.isArray(data.evaluation)
  ) {
    throw new Error('The Teach-Back service returned no structured evaluation.');
  }

  return data;
}

// ---------------------------------------------------------------------------
// Session completion and replay (Member 4)
// ---------------------------------------------------------------------------

export async function completeVoiceSession(payload) {
  // The voice page passes the full teach-back response; the evaluation
  // (with its score) is inside the "evaluation" field of that response.
  const evaluation = payload.evaluation?.evaluation ?? payload.evaluation;
  const score = evaluation?.score_percentage ?? evaluation?.score ?? evaluation?.percentage;
  if (
    score === null ||
    score === '' ||
    typeof score === 'boolean' ||
    !Number.isFinite(Number(score)) ||
    Number(score) < 0 ||
    Number(score) > 100
  ) {
    throw new Error(
      'The teach-back evaluation did not include a valid score from 0 to 100. A numeric score from the evaluator is required before this session can be saved.',
    );
  }

  const result = await requestJson('/api/voice/complete/', {
    method: 'POST',
    body: JSON.stringify({
      session_id: payload.session_id,
      student_id: getStudentId(),
      concept_id: payload.concept_id,
      language: payload.language,
      input_mode: payload.input_mode,
      confirmed_transcript: payload.confirmed_transcript,
      tutor_response: payload.tutor_response,
      teach_back: payload.teach_back,
      evaluation,
      learning_summary: payload.learning_summary,
    }),
  });
  if (!result?.session?.session_id) {
    throw new Error('The backend response did not confirm the saved learning session.');
  }
  return result;
}

export async function getReplayEvents() {
  const data = await requestJson(studentEndpoint('/api/learning/replay/'));
  if (
    !Array.isArray(data?.replay) ||
    data.replay.some((event) =>
      !Number.isFinite(Number(event.event_id)) ||
      typeof event.concept_id !== 'string' ||
      typeof event.event_type !== 'string' ||
      !event.event_data ||
      typeof event.event_data !== 'object' ||
      Array.isArray(event.event_data) ||
      Number.isNaN(new Date(event.timestamp).getTime())
    )
  ) {
    throw new Error('The cognitive replay response has an invalid format.');
  }
  return [...data.replay].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}