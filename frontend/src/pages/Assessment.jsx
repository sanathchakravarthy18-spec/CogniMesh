import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { evaluateAssessment, generateAssessment, getConcepts } from '../services/api';

export default function Assessment() {
  const [concepts, setConcepts] = useState([]);
  const [concept, setConcept] = useState(null);
  const [difficulty, setDifficulty] = useState('easy');
  const [questions, setQuestions] = useState([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getConcepts().then((list) => {
      setConcepts(list);
      if (list.length) setConcept(list[0]);
    });
  }, []);

  const loadAssessment = async (nextDifficulty = difficulty) => {
    if (!concept) {
      setError('Upload a syllabus first to generate syllabus-linked questions.');
      return;
    }

    setLoading(true);
    setError('');
    setQuestions([]);
    setIdx(0);
    setSelected('');
    setSubmitted(false);
    setEvaluation(null);

    try {
      const result = await generateAssessment(concept, nextDifficulty);
      if (!Array.isArray(result.questions) || result.questions.length === 0) {
        throw new Error('No assessment questions were generated.');
      }
      setQuestions(result.questions);
    } catch (err) {
      setError(err.message || 'Could not generate assessment questions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (concept) loadAssessment(difficulty);
  }, [concept]);

  const q = questions[idx];
  const options = q?.options && typeof q.options === 'object'
    ? Object.entries(q.options)
    : [];

  const submitAnswer = async () => {
    if (!selected || !q) return;

    setLoading(true);
    setError('');

    try {
      const result = await evaluateAssessment(q, selected);
      setEvaluation(result);
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Could not evaluate the answer.');
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    setSelected('');
    setSubmitted(false);
    setEvaluation(null);

    if (idx + 1 < questions.length) {
      setIdx((current) => current + 1);
      return;
    }

    const nextDifficulty = evaluation?.next_difficulty || difficulty;
    setDifficulty(nextDifficulty);
    loadAssessment(nextDifficulty);
  };

  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Concept-Linked Adaptive Assessment
        </span>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">Syllabus Assessment</h1>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-end">
        <label className="flex-1 min-w-[220px] text-xs font-semibold text-slate-600">
          Syllabus concept
          <select
            value={concept?.concept_id || ''}
            onChange={(event) => setConcept(concepts.find((item) => item.concept_id === event.target.value) || null)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"
          >
            {concepts.map((item) => (
              <option key={item.concept_id} value={item.concept_id}>{item.title}</option>
            ))}
          </select>
        </label>

        <label className="text-xs font-semibold text-slate-600">
          Difficulty
          <select
            value={difficulty}
            onChange={(event) => setDifficulty(event.target.value)}
            className="mt-1.5 block rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>

        <button
          onClick={() => loadAssessment(difficulty)}
          disabled={!concept || loading}
          className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium disabled:opacity-50"
        >
          Generate Questions
        </button>
      </div>

      {error && <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-sm text-rose-700">{error}</div>}

      {loading && <p className="text-sm text-slate-500">Generating or evaluating assessment...</p>}

      {q && !loading && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Question {idx + 1} of {questions.length}</span>
            <span>{concept?.title}</span>
          </div>

          <p className="text-base font-semibold text-slate-900">{q.question}</p>

          <div className="space-y-2.5">
            {options.map(([key, option]) => (
              <button
                key={key}
                disabled={submitted}
                onClick={() => setSelected(`${key}. ${option}`)}
                className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition ${
                  selected === `${key}. ${option}`
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-900 font-medium'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                {key}. {option}
              </button>
            ))}
          </div>

          {!submitted ? (
            <button
              onClick={submitAnswer}
              disabled={!selected}
              className="px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium disabled:opacity-50"
            >
              Submit Answer
            </button>
          ) : (
            <div className={`p-4 rounded-lg border space-y-2 ${evaluation?.status === 'correct' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
              <div className="flex items-center gap-2 font-bold text-sm">
                {evaluation?.status === 'correct' ? <><CheckCircle2 className="w-4 h-4" /> Correct</> : <><AlertTriangle className="w-4 h-4" /> Review Needed</>}
              </div>
              <p className="text-sm">{evaluation?.feedback || q.explanation}</p>
              {evaluation?.what_was_missing && <p className="text-xs"><strong>Missing concepts:</strong> {evaluation.what_was_missing}</p>}
              {evaluation?.misconception && evaluation.misconception !== 'none' && <p className="text-xs"><strong>Possible misconception:</strong> {evaluation.misconception}</p>}
              <button onClick={handleNext} className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium">
                <RefreshCw className="w-3.5 h-3.5" /> Next Question
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}