import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  evaluateAssessmentAnswer,
  generateAdaptiveAssessment,
  getConcepts,
  getOrCreateLearnerId,
} from '../services/api';

const INITIAL_CONCEPT_ID = 'DSA-M2-C04';

export default function Assessment() {
  const [learnerId] = useState(() => getOrCreateLearnerId());
  const [concepts, setConcepts] = useState([]);
  const [conceptId, setConceptId] = useState(INITIAL_CONCEPT_ID);
  const [question, setQuestion] = useState(null);
  const [progress, setProgress] = useState(null);
  const [selected, setSelected] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [evaluationError, setEvaluationError] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [pageError, setPageError] = useState('');

  const concept = concepts.find((item) => item.concept_id === conceptId);
  const q = question;
  const options = Object.entries(q?.options || {});
  const analysis = evaluation?.misconception_analysis;
  const isCorrect = evaluation?.status === 'correct';
  const recommendation =
    progress?.selected_concept?.recommendation ||
    progress?.recommendation;

  const loadAssessment = useCallback(
    async (
      targetConcept,
      availableConcepts,
      isMounted = () => true
    ) => {
      if (!targetConcept) return;

      setLoadingQuestion(true);
      setQuestion(null);
      setSelected(null);
      setEvaluation(null);
      setEvaluationError('');
      setPageError('');

      try {
        const prerequisiteConcepts = (
          targetConcept.prerequisite_ids || []
        ).map(
          (prerequisiteId) =>
            availableConcepts.find(
              (item) => item.concept_id === prerequisiteId
            )?.title || prerequisiteId
        );
        const result = await generateAdaptiveAssessment({
          studentId: learnerId,
          conceptId: targetConcept.concept_id,
          conceptTitle: targetConcept.title,
          conceptDescription: targetConcept.description || '',
          prerequisiteConcepts,
        });

        if (!isMounted()) return;

        setProgress(result.progress);
        setQuestion(result.questions[0]);
      } catch (error) {
        if (isMounted()) {
          setPageError(
            error.message || 'Could not generate an adaptive question.'
          );
        }
      } finally {
        if (isMounted()) setLoadingQuestion(false);
      }
    },
    [learnerId]
  );

  useEffect(() => {
    let active = true;

    const initializeAssessment = async () => {
      try {
        const availableConcepts = await getConcepts();
        if (!Array.isArray(availableConcepts) || availableConcepts.length === 0) {
          throw new Error('No concepts are available for assessment.');
        }

        const initialConcept =
          availableConcepts.find(
            (item) => item.concept_id === INITIAL_CONCEPT_ID
          ) || availableConcepts[0];
        if (!active) return;

        setConcepts(availableConcepts);
        setConceptId(initialConcept.concept_id);
        await loadAssessment(initialConcept, availableConcepts, () => active);
      } catch (error) {
        if (active) {
          setPageError(
            error.message || 'Could not load assessment concepts.'
          );
        }
      }
    };

    initializeAssessment();
    return () => {
      active = false;
    };
  }, [loadAssessment]);

  const handleConceptChange = (event) => {
    const nextConceptId = event.target.value;
    setConceptId(nextConceptId);
    const nextConcept = concepts.find(
      (item) => item.concept_id === nextConceptId
    );
    loadAssessment(nextConcept, concepts);
  };

  const handleSubmitAnswer = async () => {
    const selectedOption = options.find(([key]) => key === selected);
    if (!q || !selectedOption || evaluating) return;

    setEvaluating(true);
    setEvaluationError('');

    try {
      const result = await evaluateAssessmentAnswer({
        studentId: learnerId,
        conceptId: q.concept_id || conceptId,
        question: {
          ...q,
        },
        studentAnswer: `${selectedOption[0]}. ${selectedOption[1]}`,
      });

      setEvaluation(result);
      setProgress(result.progress);
    } catch (error) {
      setEvaluationError(
        error.message || 'Could not evaluate your answer. Please try again.'
      );
    } finally {
      setEvaluating(false);
    }
  };

  const handleNextQuestion = () => {
    loadAssessment(concept, concepts);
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
      <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            AI Adaptive Assessment
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            {concept?.title || 'Choose a concept'}
          </h1>
        </div>
        <span className="px-2.5 py-1 rounded text-xs font-mono bg-slate-100 text-slate-700">
          {q?.difficulty ||
            progress?.selected_concept?.current_difficulty ||
            'easy'} difficulty
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
        <label
          htmlFor="assessment-concept"
          className="block text-xs font-semibold text-slate-600"
        >
          Choose a concept
        </label>
        <select
          id="assessment-concept"
          value={conceptId}
          onChange={handleConceptChange}
          disabled={!concepts.length || loadingQuestion || evaluating}
          className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm disabled:opacity-60"
        >
          {concepts.map((item) => (
            <option key={item.concept_id} value={item.concept_id}>
              {item.title}
            </option>
          ))}
        </select>
      </div>

      {progress && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            Your learning progress
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['Attempted', progress.overall.total_questions_attempted],
              ['Correct', progress.overall.correct_answers],
              ['Incorrect', progress.overall.incorrect_answers],
              ['Accuracy', `${progress.overall.accuracy_percentage}%`],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-lg bg-slate-50 border border-slate-100 p-3"
              >
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
              </div>
            ))}
          </div>

          {progress.concept_performance.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Concept-wise performance
              </h2>
              <div className="space-y-1.5">
                {progress.concept_performance.map((item) => (
                  <div
                    key={item.concept_id}
                    className="flex flex-wrap justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-slate-700">
                      {concepts.find(
                        (entry) => entry.concept_id === item.concept_id
                      )?.title || item.concept_id}
                    </span>
                    <span className="text-slate-500">
                      {item.accuracy_percentage}% · {item.correct_answers}/
                      {item.total_questions_attempted} correct ·{' '}
                      {item.current_difficulty}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {recommendation && (
            <div className="flex gap-3 rounded-lg bg-indigo-50 border border-indigo-100 p-3.5">
              <BookOpen className="w-4 h-4 shrink-0 text-indigo-600 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-indigo-950">
                  {recommendation.title}
                </p>
                <p className="mt-1 text-sm text-indigo-900">
                  {recommendation.message}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {pageError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <p>{pageError}</p>
          {concept && (
            <button
              onClick={() => loadAssessment(concept)}
              disabled={loadingQuestion}
              className="mt-2 font-semibold underline disabled:opacity-50"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {loadingQuestion && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-900"
        >
          <LoaderCircle className="w-4 h-4 animate-spin" />
          Generating a question for your current level...
        </div>
      )}

      {q && !loadingQuestion && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Question{' '}
              {progress.selected_concept.total_questions_attempted +
                (evaluation ? 0 : 1)}
            </span>
            <span className="font-mono">{q.question_id}</span>
          </div>

          <p className="text-base font-semibold text-slate-900">
            {q.question}
          </p>

          <div className="space-y-2.5">
            {options.map(([key, option]) => (
              <button
                key={key}
                disabled={Boolean(evaluation) || evaluating}
                onClick={() => setSelected(key)}
                className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition ${
                  selected === key
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-900 font-medium'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <span className="font-semibold">{key}.</span> {option}
              </button>
            ))}
          </div>

          {!evaluation && (
            <button
              onClick={handleSubmitAnswer}
              disabled={selected === null || evaluating}
              className="px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {evaluating ? 'Evaluating answer...' : 'Submit Answer'}
            </button>
          )}

          {evaluation && (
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

              {analysis && (
                <div className="rounded-lg border border-current/15 bg-white/70 p-4 space-y-3">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Sparkles className="w-4 h-4" />
                    {classificationLabel[analysis.classification] ||
                      'Misconception analysis'}
                  </div>
                  {analysis.misconception_detected ? (
                    <>
                      <p className="text-sm">
                        <strong>Misunderstanding:</strong>{' '}
                        {analysis.misconception}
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
                      No specific incorrect belief was found in your answer.
                      The feedback below focuses on the concept, not an
                      assumed misconception.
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
              )}

              {evaluation.improvement_tip && (
                <p className="text-sm">
                  <strong>Tip:</strong> {evaluation.improvement_tip}
                </p>
              )}

              <button
                onClick={handleNextQuestion}
                disabled={loadingQuestion}
                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Next adaptive question
              </button>
            </div>
          )}

          {evaluationError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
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
      )}
    </div>
  );
}