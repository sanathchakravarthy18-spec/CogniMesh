import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const API_BASE = 'http://127.0.0.1:8000';
const LEARNER_ID_STORAGE_KEY = 'cognimesh_learner_id';
const ACTIVE_CONCEPTS_STORAGE_KEY = 'cognimesh_active_concepts';
const REPLAY_STORAGE_KEY = 'cognimesh_replay';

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

const DEFAULT_REPLAY = [
  {
    event_id: 'EV-101',
    concept_id: 'DSA-M2-C01',
    concept_title: 'Binary Search Tree Insertion',
    event_type: 'voice_session',
    summary: 'Explained BST invariant and passed teach-back without misconceptions.',
    details: 'Confirmed transcript + teach-back verified (English).',
    created_at: '2026-12-03 17:15',
  },
  {
    event_id: 'EV-102',
    concept_id: 'DSA-M2-C02',
    concept_title: 'BST Deletion (Two-Child Case)',
    event_type: 'assessment',
    summary: 'Scored 1/2. Flagged misconception: unlinking inorder successor.',
    details: 'Evidence linked to Knowledge Gap X-Ray.',
    created_at: '2026-12-03 18:05',
  },
];

export function getOrCreateLearnerId() {
  let learnerId = localStorage.getItem(LEARNER_ID_STORAGE_KEY);
  if (!learnerId) {
    learnerId =
      globalThis.crypto?.randomUUID?.() ||
      `learner-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(LEARNER_ID_STORAGE_KEY, learnerId);
  }
  return learnerId;
}

async function getJson(path, options = {}) {
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || data.detail || `HTTP ${response.status}`);
    }
    return data;
  } catch (error) {
    console.error(`API request failed: ${path}`, error);
    return null;
  }
}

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

  const data = await response.json().catch(() => ({}));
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

async function extractTextFromPdf(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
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
  const slideNames = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const parser = new DOMParser();
  const chunks = [];
  for (const slideName of slideNames) {
    const xmlText = await zip.files[slideName].async('string');
    const documentXml = parser.parseFromString(xmlText, 'application/xml');
    const slideText = Array.from(documentXml.getElementsByTagNameNS('*', 't'))
      .map((node) => node.textContent?.trim())
      .filter(Boolean)
      .join(' ')
      .trim();
    if (slideText) chunks.push(slideText);
  }
  return chunks.join('\n');
}

function buildConceptsFromText(rawText, filename) {
  const prefix =
    filename
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 4)
      .toUpperCase() || 'DECK';

  const sentences = rawText
    .split(/[\r\n]+|[.!?]+(?=\s|$)/)
    .map((line) => line.replace(/^[\s•\-*#\d.)]+/, '').trim())
    .filter((line) => line.length >= 8 && line.length <= 120);

  const topics = [];
  for (const sentence of sentences) {
    if (!topics.some((topic) => topic.toLowerCase() === sentence.toLowerCase())) {
      topics.push(sentence);
    }
    if (topics.length >= 6) break;
  }
  if (!topics.length) return null;

  return topics.map((topic, index) => ({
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
        : index === topics.length - 1
          ? 'in_progress'
          : 'gap_detected',
  }));
}

export function saveActiveConcepts(concepts) {
  if (Array.isArray(concepts) && concepts.length) {
    localStorage.setItem(ACTIVE_CONCEPTS_STORAGE_KEY, JSON.stringify(concepts));
  }
}

export async function getConcepts() {
  const stored = JSON.parse(
    localStorage.getItem(ACTIVE_CONCEPTS_STORAGE_KEY) || 'null'
  );
  const backendData = await getJson('/api/syllabus/concepts/');
  if (Array.isArray(backendData) && backendData.length) return backendData;
  if (backendData?.concepts && Array.isArray(backendData.concepts)) {
    return backendData.concepts;
  }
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

  if (file.name.toLowerCase().endsWith('.pdf')) {
    try {
      const formData = new FormData();
      formData.append('pdf_file', file);
      const response = await fetch(`${API_BASE}/api/syllabus/upload/`, {
        method: 'POST',
        body: formData,
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        const concepts = await getConcepts();
        saveActiveConcepts(concepts);
        return {
          status: data.status || 'compiled',
          source: 'backend_pdf',
          filename: file.name,
          concepts,
        };
      }
    } catch (error) {
      console.warn('Backend syllabus upload failed:', error);
    }
  }

  const lowerName = file.name.toLowerCase();
  let extractedText = '';
  try {
    if (lowerName.endsWith('.pdf')) {
      extractedText = await extractTextFromPdf(file);
    } else if (lowerName.endsWith('.pptx')) {
      extractedText = await extractTextFromPptx(file);
    } else if (
      lowerName.endsWith('.txt') ||
      lowerName.endsWith('.md') ||
      lowerName.endsWith('.csv') ||
      file.type.startsWith('text/')
    ) {
      extractedText = await file.text();
    }
  } catch (error) {
    console.warn('File text extraction failed:', error);
  }

  if (extractedText.trim()) {
    const concepts = buildConceptsFromText(extractedText, file.name);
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

  const fallbackConcepts = SAMPLE_CONCEPTS.map((concept, index) => ({
    ...concept,
    concept_id: `FILE-C0${index + 1}`,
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
  const data = await getJson('/api/tutor/explain/', {
    method: 'POST',
    body: JSON.stringify({
      concept_id: concept.concept_id,
      concept_title: concept.title,
      concept_description: concept.description,
      learner_level: 'beginner',
      language: 'English',
    }),
  });
  if (data) return data;

  return {
    concept_id: concept.concept_id,
    explanation: `${concept.title} ensures predictable performance by maintaining structural invariants. ${concept.description}`,
    example: `Trace ${concept.title} on a small concrete example.`,
    takeaway: `Verify prerequisite (${concept.prerequisite_ids?.[0] || 'core fundamentals'}) before applying ${concept.title}.`,
    socratic_question: `What edge case in "${concept.title}" fails first if overlooked?`,
  };
}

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
    throw new Error('The assessment service returned no misconception analysis.');
  }
  return data;
}

export async function getVoiceTutorResponse({
  transcript,
  language,
  conceptId,
  conceptTitle,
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
      concept_title: conceptTitle,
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

export async function getSocraticFollowUp({
  concept,
  studentAnswer,
  originalQuestion = '',
}) {
  const data = await postJsonRequest(
    '/api/tutor/socratic/follow-up/',
    {
      concept,
      student_answer: studentAnswer,
      original_question: originalQuestion,
    },
    'Socratic Co-Pilot'
  );
  if (data.success === false) {
    throw new Error(data.error || 'Socratic evaluation failed.');
  }
  return data;
}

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

export async function completeVoiceSession(payload) {
  const existing =
    JSON.parse(localStorage.getItem(REPLAY_STORAGE_KEY) || 'null') ||
    DEFAULT_REPLAY;

  const sessionPayload = {
    session_id:
      payload.session_id ||
      payload.sessionId ||
      `voice-${Date.now()}`,
    student_id:
      payload.student_id ||
      payload.studentId ||
      getOrCreateLearnerId(),
    concept_id:
      payload.concept_id ||
      payload.conceptId ||
      'GENERAL',
    language: payload.language || payload.language_code || 'English',
    input_mode: payload.input_mode || payload.inputMode || 'text',
    confirmed_transcript: payload.confirmed_transcript || payload.transcript_text || '',
    tutor_response: payload.tutor_response || {},
    teach_back: payload.teach_back || payload.teach_back_text || '',
    evaluation: payload.evaluation || {
      score: payload.score ?? 0,
      summary: payload.learning_summary || '',
    },
    learning_summary: payload.learning_summary || '',
  };

  try {
    const remote = await postJsonRequest(
      '/api/voice/complete/',
      sessionPayload,
      'Voice Learning service'
    );
    return remote;
  } catch (error) {
    const localEvent = {
      event_id: `EV-${Date.now().toString().slice(-4)}`,
      concept_id: sessionPayload.concept_id,
      concept_title: payload.concept_title || payload.conceptId || 'Learning Session',
      event_type: 'voice_session',
      summary: `Voice Learning Agent (${sessionPayload.input_mode}, ${sessionPayload.language}): ${sessionPayload.learning_summary}`,
      details: `Q: "${sessionPayload.confirmed_transcript}" | Teach-back: "${sessionPayload.teach_back}"`,
      created_at:
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }) + ' · Today',
    };
    localStorage.setItem(
      REPLAY_STORAGE_KEY,
      JSON.stringify([localEvent, ...existing])
    );
    return { saved: false, fallback: true, error: error.message, event: localEvent };
  }
}

export async function getReplayEvents() {
  const studentId = getOrCreateLearnerId();
  const remote = await getJson(
    `/api/learning/replay/?student_id=${encodeURIComponent(studentId)}`
  );
  if (remote?.timeline && Array.isArray(remote.timeline)) {
    return remote.timeline.map((event) => ({
      event_id: event.event_id,
      concept_id: event.concept_id,
      concept_title: event.event_data?.concept_title || event.concept_id,
      event_type:
        event.event_type === 'assessment_attempt'
          ? 'assessment'
          : event.event_type?.includes('voice')
            ? 'voice_session'
            : event.event_type,
      summary:
        event.event_data?.summary ||
        event.event_data?.student_explanation ||
        event.event_type,
      details:
        event.event_data?.details ||
        JSON.stringify(event.event_data || {}),
      created_at: event.timestamp
        ? new Date(event.timestamp).toLocaleString()
        : 'Saved event',
    }));
  }

  return (
    JSON.parse(localStorage.getItem(REPLAY_STORAGE_KEY) || 'null') ||
    DEFAULT_REPLAY
  );
}
