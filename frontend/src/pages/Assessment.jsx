import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardX,
  Maximize,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  evaluateAssessment,
  generateAssessment,
  getConcepts,
  trackAssessmentIntegrityEvent,
} from '../services/api';

function createAttemptId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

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
  const [examActive, setExamActive] = useState(false);
  const [integrityEvents, setIntegrityEvents] = useState([]);
  const [integrityNotice, setIntegrityNotice] = useState('');
  const [fullscreenNotice, setFullscreenNotice] = useState('');
  const [currentAttemptId, setCurrentAttemptId] = useState('');
  const attemptIdRef = useRef('');
  const lastIntegrityEventAt = useRef(0);
  const suppressFullscreenExit = useRef(false);
  const studentId = localStorage.getItem('cognimesh_student_id');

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
      const attemptId = createAttemptId();
      const result = await generateAssessment(concept, nextDifficulty, {
        studentId,
        attemptId,
      });
      if (!Array.isArray(result.questions) || result.questions.length === 0) {
        throw new Error('No assessment questions were generated.');
      }
      attemptIdRef.current = result.attempt_id;
      setCurrentAttemptId(result.attempt_id);
      setQuestions(result.questions);
      return true;
    } catch (err) {
      setError(err.message || 'Could not generate assessment questions.');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const recordIntegrityEvent = useCallback((eventType) => {
    if (!examActive) return;
    const now = Date.now();
    if (now - lastIntegrityEventAt.current < 1200) return;
    lastIntegrityEventAt.current = now;
    setIntegrityEvents((events) => [...events, { eventType, at: new Date().toISOString() }]);

    if (!studentId || !concept?.concept_id || !attemptIdRef.current) {
      setIntegrityNotice('This integrity alert was not saved to the server.');
      return;
    }

    trackAssessmentIntegrityEvent({
      studentId,
      conceptId: concept.concept_id,
      attemptId: attemptIdRef.current,
      eventType,
    }).then(() => {
      setIntegrityNotice('');
    }).catch((trackingError) => {
      setIntegrityNotice(`Integrity alert could not be saved: ${trackingError.message}`);
    });
  }, [concept, examActive, studentId]);

  useEffect(() => {
    if (!examActive) return undefined;

    const handleKeyDown = (event) => {
      const key = event.key.toLowerCase();
      const commandKey = event.ctrlKey || event.metaKey;
      let violation = '';

      if (commandKey && ['c', 'x', 'v'].includes(key)) {
        violation = { c: 'copy_attempt', x: 'cut_attempt', v: 'paste_attempt' }[key];
      } else if (
        event.key === 'PrintScreen' ||
        (event.metaKey && event.shiftKey && ['3', '4', '5', 's'].includes(key))
      ) {
        violation = 'screenshot_shortcut';
      } else if (commandKey && key === 'p') {
        violation = 'print_shortcut';
      } else if (
        event.key === 'F12' ||
        (commandKey && event.shiftKey && ['i', 'j', 'c'].includes(key))
      ) {
        violation = 'devtools_shortcut';
      }

      if (violation) {
        event.preventDefault();
        recordIntegrityEvent(violation);
      }
    };

    const blockClipboard = (event) => {
      event.preventDefault();
      recordIntegrityEvent(`${event.type}_attempt`);
    };
    const blockContextMenu = (event) => {
      event.preventDefault();
      recordIntegrityEvent('context_menu_attempt');
    };
    const blockSelection = (event) => {
      event.preventDefault();
      recordIntegrityEvent('selection_attempt');
    };
    const handleVisibility = () => {
      if (document.hidden) recordIntegrityEvent('tab_hidden');
    };
    const handleBlur = () => recordIntegrityEvent('focus_lost');
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && !suppressFullscreenExit.current) {
        recordIntegrityEvent('fullscreen_exit');
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('copy', blockClipboard);
    document.addEventListener('cut', blockClipboard);
    document.addEventListener('paste', blockClipboard);
    document.addEventListener('contextmenu', blockContextMenu);
    document.addEventListener('selectstart', blockSelection);
    document.addEventListener('visibilitychange', handleVisibility);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('blur', handleBlur);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('copy', blockClipboard);
      document.removeEventListener('cut', blockClipboard);
      document.removeEventListener('paste', blockClipboard);
      document.removeEventListener('contextmenu', blockContextMenu);
      document.removeEventListener('selectstart', blockSelection);
      document.removeEventListener('visibilitychange', handleVisibility);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('blur', handleBlur);
    };
  }, [examActive, recordIntegrityEvent]);

  const startMonitoredAssessment = async () => {
    if (!studentId) {
      setError('Select Student Portal from Login to save assessment integrity events.');
      return;
    }
    if (!concept) {
      setError('Upload a syllabus first to generate syllabus-linked questions.');
      return;
    }

    setError('');
    setIntegrityNotice('');
    setFullscreenNotice('');
    setIntegrityEvents([]);
    lastIntegrityEventAt.current = 0;

    let fullscreenRequest;
    if (document.documentElement.requestFullscreen) {
      try {
        fullscreenRequest = document.documentElement.requestFullscreen();
      } catch {
        setFullscreenNotice('Fullscreen could not be enabled. Monitoring will continue in this window.');
      }
    } else {
      setFullscreenNotice('Fullscreen is not supported by this browser. Monitoring will continue in this window.');
    }
    if (fullscreenRequest) {
      try {
        await fullscreenRequest;
      } catch {
        setFullscreenNotice('Fullscreen permission was declined. Monitoring will continue in this window.');
      }
    }

    const started = await loadAssessment(difficulty);
    if (started) {
      setExamActive(true);
    } else if (document.fullscreenElement) {
      suppressFullscreenExit.current = true;
      await document.exitFullscreen().catch(() => {});
      suppressFullscreenExit.current = false;
    }
  };

  const endMonitoredAssessment = async () => {
    setExamActive(false);
    attemptIdRef.current = '';
    setCurrentAttemptId('');
    setQuestions([]);
    setIdx(0);
    setSelected('');
    setSubmitted(false);
    setEvaluation(null);
    if (document.fullscreenElement) {
      suppressFullscreenExit.current = true;
      try {
        await document.exitFullscreen();
      } catch {
        setFullscreenNotice('Could not exit fullscreen automatically. Press Escape to leave fullscreen.');
      } finally {
        suppressFullscreenExit.current = false;
      }
    }
  };

  const q = questions[idx];
  const options = q?.options && typeof q.options === 'object'
    ? Object.entries(q.options)
    : [];

  const submitAnswer = async () => {
    if (!selected || !q) return;

    setLoading(true);
    setError('');

    try {
      const result = await evaluateAssessment(
        attemptIdRef.current,
        q,
        selected,
        studentId
      );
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
    <div
      className="p-6 lg:p-8 max-w-3xl mx-auto space-y-6"
      style={examActive ? {
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        maxWidth: 'none',
        overflowY: 'auto',
        background: '#F8FAFC',
      } : undefined}
    >
      <div className="border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Concept-Linked Adaptive Assessment
            </span>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Syllabus Assessment</h1>
          </div>
          {examActive && (
            <button
              onClick={endMonitoredAssessment}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              End monitored assessment
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-end">
        <label className="flex-1 min-w-[220px] text-xs font-semibold text-slate-600">
          Syllabus concept
          <select
            value={concept?.concept_id || ''}
            onChange={(event) => setConcept(concepts.find((item) => item.concept_id === event.target.value) || null)}
            disabled={examActive || loading}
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
            disabled={examActive || loading}
            className="mt-1.5 block rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>

        <button
          onClick={examActive ? endMonitoredAssessment : startMonitoredAssessment}
          disabled={!concept || loading}
          className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium disabled:opacity-50"
        >
          {examActive ? 'End Assessment' : 'Start Monitored Assessment'}
        </button>
      </div>

      {examActive && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="flex-1">
              <p className="font-semibold">Integrity monitoring is active</p>
              <p className="mt-1 text-xs leading-relaxed">
                Copy, paste, selection, print and common screenshot shortcuts are blocked where the browser permits;
                focus changes and fullscreen exits are recorded. Operating-system screenshots cannot be reliably
                blocked in a web app, so a candidate watermark is shown as a deterrent.
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold">
                <ShieldAlert className="h-3.5 w-3.5" />
                {integrityEvents.length} flagged {integrityEvents.length === 1 ? 'event' : 'events'} · flags do not automatically change your score
              </p>
              {integrityNotice && <p role="alert" className="mt-2 text-xs font-semibold text-rose-700">{integrityNotice}</p>}
              {fullscreenNotice && <p className="mt-2 text-xs">{fullscreenNotice}</p>}
            </div>
            <ClipboardX className="hidden h-5 w-5 shrink-0 text-amber-700 sm:block" />
          </div>
        </div>
      )}

      {error && <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-sm text-rose-700">{error}</div>}

      {loading && <p className="text-sm text-slate-500">Generating or evaluating assessment...</p>}

      {q && !loading && (
        <div
          className="relative overflow-hidden bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-2xs select-none"
          onCopy={(event) => event.preventDefault()}
          onCut={(event) => event.preventDefault()}
          onPaste={(event) => event.preventDefault()}
          onContextMenu={(event) => event.preventDefault()}
        >
          {examActive && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 grid grid-cols-2 place-items-center gap-8 overflow-hidden select-none">
              {Array.from({ length: 12 }, (_, index) => (
                <span key={index} className="rotate-[-24deg] whitespace-nowrap text-[10px] font-bold uppercase tracking-widest text-slate-400/25">
                  CogniMesh · Candidate {studentId?.slice(-4) || '????'} · {currentAttemptId.slice(-6)}
                </span>
              ))}
            </div>
          )}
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
              <p className="text-sm">{evaluation?.feedback || 'Your answer was evaluated.'}</p>
              {evaluation?.what_was_missing && <p className="text-xs"><strong>Missing concepts:</strong> {evaluation.what_was_missing}</p>}
              {evaluation?.misconception && evaluation.misconception !== 'none' && <p className="text-xs"><strong>Possible misconception:</strong> {evaluation.misconception}</p>}
              <button onClick={handleNext} className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium">
                <RefreshCw className="w-3.5 h-3.5" /> Next Question
              </button>
            </div>
          )}
        </div>
      )}
      {!examActive && fullscreenNotice && (
        <p className="flex items-center gap-1.5 text-xs text-amber-700">
          <Maximize className="h-3.5 w-3.5" /> {fullscreenNotice}
        </p>
      )}
    </div>
  );
}