import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const GEMINI_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';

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

export async function getVoiceTutorResponse({ conceptId, conceptTitle, transcript, language }) {
  const aiText = await callGemini(
    `You are CogniMesh Voice Learning Agent (${language}). Concept: "${conceptTitle}" (${conceptId}). Student asked: "${transcript}". Give a clear explanation, a short example, and a teach-back question.`
  );
  if (aiText) {
    return {
      explanation: aiText,
      example: `Test "${conceptTitle}" on a small concrete example.`,
      takeaway: `State the governing rule for ${conceptTitle} clearly.`,
      teach_back_question: `How would you explain ${conceptTitle} in your own words?`,
    };
  }
  return {
    explanation: `Regarding "${conceptTitle}" and "${transcript}", focus on the state transition and governing condition at each step.`,
    example: `Trace "${conceptTitle}" on a small input and check how the invariant holds.`,
    takeaway: `State the main rule for ${conceptTitle} clearly before generalizing.`,
    teach_back_question: `How would you explain ${conceptTitle} in your own words?`,
  };
}

export async function evaluateTeachBack({ conceptId, teachBackText }) {
  const aiText = await callGemini(
    `Evaluate this student teach-back for concept ${conceptId}: "${teachBackText}". Mention strengths, missing ideas, possible misconceptions, and next step.`
  );
  if (aiText) {
    return {
      strengths: aiText,
      missing_ideas: 'Review edge cases and complexity trade-offs.',
      possible_misconception: 'None detected beyond notes above.',
      next_step: 'Open Cognitive Replay or run an Assessment check.',
    };
  }
  const strong = teachBackText.trim().length > 25;
  return {
    strengths: strong
      ? 'Clear explanation of the core mechanism and why it matters.'
      : 'Good start identifying the main idea.',
    missing_ideas: strong
      ? 'Add a concrete edge case or trade-off to complete the explanation.'
      : 'Include the key condition and step-by-step effect.',
    possible_misconception: strong ? 'None detected.' : 'Explanation is brief; verify edge cases.',
    next_step: 'Review in Cognitive Replay or run an Assessment check.',
  };
}

export async function completeVoiceSession(payload) {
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
  return { saved: true, event: newEvent };
}

export async function getReplayEvents() {
  return JSON.parse(localStorage.getItem('cognimesh_replay') || 'null') || DEFAULT_REPLAY;
}