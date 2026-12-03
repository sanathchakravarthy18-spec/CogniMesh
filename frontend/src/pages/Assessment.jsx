import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { evaluateAssessmentAnswer } from '../services/api';

const QUESTIONS = [
  {
    question_id: 'Q-AVL-01',
    concept_id: 'DSA-M2-C04',
    concept_title: 'AVL Tree Rotations & Balance Factors',
    prompt:
      'After inserting key 25 into an AVL tree, node 30 has a balance factor of +2 and its left child (20) has a balance factor of -1. Which rotation restores balance?',
    options: [
      'Single Right (LL) Rotation at node 30',
      'Left-Right (LR) Double Rotation: Left at 20, then Right at 30',
      'Single Left (RR) Rotation at node 20',
      'No rotation needed because |bf| <= 2',
    ],
    correctIndex: 1,
    explanation:
      'Because the imbalance forms a zig-zag (left child is right-heavy), a Left-Right (LR) double rotation is required.',
  },
  {
    question_id: 'Q-BST-02',
    concept_id: 'DSA-M2-C02',
    concept_title: 'BST Deletion (Two-Child Case)',
    prompt:
      'When deleting a node with two children in a Binary Search Tree, which node can safely replace it to preserve the BST invariant?',
    options: [
      'Any leaf node in the tree',
      'The root of the entire tree',
      'The inorder successor (minimum node in the right subtree)',
      'The immediate left child without modifying subtrees',
    ],
    correctIndex: 2,
    explanation:
      'The inorder successor is greater than all nodes in the left subtree and smaller than all remaining nodes in the right subtree.',
  },
];

export default function Assessment() {
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [evaluation, setEvaluation] = useState(null);
  const [evaluationError, setEvaluationError] = useState('');
  const [evaluating, setEvaluating] = useState(false);

  const q = QUESTIONS[idx];
  const analysis = evaluation?.misconception_analysis;
  const isCorrect = evaluation?.status === 'correct';

  const handleNext = () => {
    setSelected(null);
    setSubmitted(false);
    setEvaluation(null);
    setEvaluationError('');
    setIdx((prev) => (prev + 1) % QUESTIONS.length);
  };

  const handleSubmitAnswer = async () => {
    if (selected === null || evaluating) return;

    setEvaluating(true);
    setEvaluationError('');

    try {
      const result = await evaluateAssessmentAnswer({
        question: {
          question: q.prompt,
          correct_answer: q.options[q.correctIndex],
          explanation: q.explanation,
          marks: 2,
          concept_tested: q.concept_title,
          difficulty: 'easy',
        },
        studentAnswer: q.options[selected],
      });

      setEvaluation(result);
      setSubmitted(true);
    } catch (error) {
      setEvaluationError(
        error.message || 'Could not evaluate your answer. Please try again.'
      );
    } finally {
      setEvaluating(false);
    }
  };

  const classificationLabel = {
    misconception: 'Misconception identified',
    incomplete: 'Answer is incomplete',
    vague: 'More detail is needed',
    incorrect: 'Incorrect answer; no specific misconception identified',
    insufficient_evidence: 'Not enough evidence to identify a misconception',
    none: 'No misconception detected',
  };

  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto space-y-6">
      <div className="border-b border-slate-200 pb-4 flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Concept-Linked Adaptive Assessment
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            {q.concept_title}
          </h1>
        </div>
        <span className="px-2.5 py-1 rounded text-xs font-mono bg-slate-100 text-slate-700">
          {q.concept_id}
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-2xs">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Question {idx + 1} of {QUESTIONS.length}
          </span>
          <span className="font-mono">{q.question_id}</span>
        </div>

        <p className="text-base font-semibold text-slate-900">{q.prompt}</p>

        <div className="space-y-2.5">
          {q.options.map((opt, i) => (
            <button
              key={i}
              disabled={submitted || evaluating}
              onClick={() => setSelected(i)}
              className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition ${
                selected === i
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-900 font-medium'
                  : 'border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>

        {!submitted ? (
          <button
            onClick={handleSubmitAnswer}
            disabled={selected === null || evaluating}
            className="px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {evaluating ? 'Analysing answer...' : 'Submit Answer'}
          </button>
        ) : (
          <div
            className={`p-4 rounded-lg border space-y-4 ${
              isCorrect
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : evaluation.status === 'partially_correct'
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                {isCorrect ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                {evaluation.status === 'partially_correct'
                  ? 'Partially correct'
                  : isCorrect
                    ? 'Correct'
                    : 'Needs review'}
              </div>
              <span className="text-xs font-semibold">
                Score: {evaluation.marks_awarded}/{evaluation.max_marks}
              </span>
            </div>
            <p className="text-sm">{evaluation.feedback}</p>

            {evaluation.what_was_correct && (
              <p className="text-sm">
                <strong>What you understood:</strong>{' '}
                {evaluation.what_was_correct}
              </p>
            )}
            {evaluation.what_was_missing && (
              <p className="text-sm">
                <strong>What to work on:</strong>{' '}
                {evaluation.what_was_missing}
              </p>
            )}

            <div className="rounded-lg border border-current/15 bg-white/70 p-4 space-y-3">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Sparkles className="w-4 h-4" />
                {classificationLabel[analysis.classification] ||
                  'Misconception analysis'}
              </div>
              {analysis.misconception_detected ? (
                <>
                  <p className="text-sm">
                    <strong>Misunderstanding:</strong> {analysis.misconception}
                  </p>
                  {analysis.evidence && (
                    <p className="text-sm">
                      <strong>Evidence from your answer:</strong>{' '}
                      “{analysis.evidence}”
                    </p>
                  )}
                  {analysis.why_confused && (
                    <p className="text-sm">
                      <strong>Why this may be confusing:</strong>{' '}
                      {analysis.why_confused}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm">
                  No specific incorrect belief was found in your answer. The
                  feedback below focuses on the concept, not an assumed
                  misconception.
                </p>
              )}

              {analysis.correct_mental_model && (
                <p className="text-sm">
                  <strong>Correct mental model:</strong>{' '}
                  {analysis.correct_mental_model}
                </p>
              )}
              {analysis.recommended_activity && (
                <p className="text-sm">
                  <strong>Try this next:</strong>{' '}
                  {analysis.recommended_activity}
                </p>
              )}
              {analysis.prerequisite_concepts?.length > 0 && (
                <p className="text-sm">
                  <strong>Review first:</strong>{' '}
                  {analysis.prerequisite_concepts.join(', ')}
                </p>
              )}
            </div>

            {evaluation.improvement_tip && (
              <p className="text-sm">
                <strong>Tip:</strong> {evaluation.improvement_tip}
              </p>
            )}

            <button
              onClick={handleNext}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Next Question
            </button>
          </div>
        )}
        {evaluationError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          >
            <p>{evaluationError}</p>
            <button
              onClick={handleSubmitAnswer}
              disabled={evaluating}
              className="mt-2 font-semibold underline disabled:opacity-50"
            >
              Retry evaluation
            </button>
          </div>
        )}
      </div>
    </div>
  );
}