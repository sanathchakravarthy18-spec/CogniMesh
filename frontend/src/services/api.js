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

const LEARNER_ID_STORAGE_KEY = 'cognimesh_learner_id';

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

async function tryFetch(path, options = {}) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    return null;
  }
}

export async function getConcepts() {
  const data = await tryFetch('/api/concepts/');
  return data?.concepts || data || SAMPLE_CONCEPTS;
}

export async function uploadSyllabus(file) {
  if (file) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API_BASE}/api/syllabus/upload/`, {
        method: 'POST',
        body: formData,
      });
      if (res.ok) return await res.json();
    } catch {
      // Fallback to verified sample concept catalogue
    }
  }
  return {
    status: 'compiled',
    filename: file ? file.name : 'sample_dsa_syllabus.pdf',
    concepts: SAMPLE_CONCEPTS,
  };
}

export async function getTutorExplanation(concept) {
  const data = await tryFetch('/api/tutor/explain/', {
    method: 'POST',
    body: JSON.stringify({ concept_id: concept.concept_id }),
  });
  if (data) return data;
  return {
    concept_id: concept.concept_id,
    explanation: `${concept.title} ensures predictable performance by maintaining structural invariants. ${concept.description}`,
    example: `Think of ${concept.title} like organizing a library shelf so you never scan every book—each step cuts the search space in half.`,
    takeaway: `Always verify the prerequisite (${concept.prerequisite_ids[0] || 'core fundamentals'}) before applying transformations.`,
    socratic_question: `What happens to lookup time if we skip balancing after inserting sorted keys?`,
  };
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

export async function getVoiceTutorResponse({ transcript, language }) {
  const languageNames = {
    'en-IN': 'English',
    'kn-IN': 'Kannada',
    'hi-IN': 'Hindi',
  };

  const data = await tryFetch('/api/tutor/voice/ask/', {
    method: 'POST',
    body: JSON.stringify({
      transcript,
      learner_level: 'beginner',
      language: languageNames[language] || 'English',
    }),
  });

  if (!data) {
    throw new Error(
      'Could not connect to the AI Voice Tutor. Check that Django is running.'
    );
  }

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

export async function completeVoiceSession(payload) {
  const remote = await tryFetch('/api/voice/complete/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  const existing = JSON.parse(localStorage.getItem('cognimesh_replay') || 'null') || DEFAULT_REPLAY;
  const newEvent = {
    event_id: `EV-${Date.now().toString().slice(-4)}`,
    concept_id: payload.concept_id,
    concept_title: payload.concept_title,
    event_type: 'voice_session',
    summary: `Voice Learning Agent (${payload.input_mode}, ${payload.language_code}): ${payload.learning_summary}`,
    details: `Q: "${payload.transcript_text}" | Teach-back: "${payload.teach_back_text}"`,
    created_at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · Today',
  };
  localStorage.setItem('cognimesh_replay', JSON.stringify([newEvent, ...existing]));
  return remote || { saved: true, event: newEvent };
}

export async function getReplayEvents() {
  const data = await tryFetch('/api/learning/replay/');
  if (data?.events) return data.events;
  return JSON.parse(localStorage.getItem('cognimesh_replay') || 'null') || DEFAULT_REPLAY;
}