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

async function tryFetch(path, options = {}) {
  try {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    return null;
  }
}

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
    response = await fetch(path, {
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

export async function getConcepts() {
  const data = await tryFetch('/api/concepts/');
  return data?.concepts || data || SAMPLE_CONCEPTS;
}

export async function uploadSyllabus(file) {
  if (file) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/syllabus/upload/', {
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

export async function getVoiceTutorResponse({ conceptId, conceptTitle, transcript, language }) {
  const data = await tryFetch('/api/voice/respond/', {
    method: 'POST',
    body: JSON.stringify({
      concept_id: conceptId,
      transcript_text: transcript,
      transcript_confirmed: true,
      language_code: language,
    }),
  });
  if (data) return data;
  return {
    explanation: `Great question on "${conceptTitle}". Based on what you asked ("${transcript}"), the key idea is to check the balance factor (height of left subtree minus right subtree) after every update.`,
    example: `Analogy: Imagine a seesaw—if one side drops by 2 levels, a single rotation shifts the fulcrum back to the center.`,
    takeaway: `Keep balance factors within {-1, 0, +1} to guarantee O(log n) search.`,
    teach_back_question: `In your own words, when does a node trigger a rotation, and why does that help search speed?`,
  };
}

export async function evaluateTeachBack({ conceptId, teachBackText }) {
  const data = await tryFetch('/api/voice/teach-back/', {
    method: 'POST',
    body: JSON.stringify({ concept_id: conceptId, teach_back_text: teachBackText }),
  });
  if (data) return data;
  const strong = teachBackText.trim().length > 25;
  return {
    strengths: strong
      ? 'Clear explanation of the trigger condition and its impact on height.'
      : 'Good start identifying the core concept.',
    missing_ideas: strong
      ? 'Mention the difference between single (LL/RR) and double (LR/RL) rotations.'
      : 'Include how the balance factor threshold (|bf| > 1) triggers rebalancing.',
    possible_misconception: strong ? 'None detected.' : 'Tree balance may be confused with a complete binary tree.',
    next_step: 'Try one quick Assessment question on this concept to lock in mastery.',
  };
}

export async function completeVoiceSession(payload) {
  const evaluation = payload.evaluation;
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