import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Clock3,
  GraduationCap,
  History,
  LoaderCircle,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import {
  endViva,
  getVivaHistory,
  getVivaReport,
  getVivaTopics,
  startViva,
  submitVivaAnswer,
} from '../services/api';

const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'];
const DURATIONS = [5, 10, 15, 20];

function formatTimestamp(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function Report({ session }) {
  const report = session.report;
  if (!report) return null;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-br from-indigo-700 to-violet-700 p-6 text-white">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200">Viva complete</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold">{report.score}<span className="text-lg text-indigo-200"> / 100</span></h2>
            <p className="mt-1 text-sm text-indigo-100">{session.subject} · {session.topic}</p>
          </div>
          <div className="rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-center">
            <p className="text-[10px] uppercase tracking-widest text-indigo-200">Grade</p>
            <p className="text-3xl font-bold">{report.grade}</p>
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">Weighted criteria</h3>
        <div className="mt-3 space-y-3">
          {Object.entries(report.criteria || {}).map(([key, item]) => (
            <div key={key}>
              <div className="flex justify-between gap-3 text-xs">
                <span className="font-medium text-slate-700">{item.label} <span className="text-slate-400">({item.weight}%)</span></span>
                <span className="font-semibold text-slate-900">{item.marks} / {item.weight}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-indigo-600" style={{ width: `${item.score}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        {[
          ['Strengths', report.strengths, 'text-emerald-700'],
          ['Areas to improve', report.weaknesses, 'text-amber-700'],
          ['Misconceptions identified', report.misconceptions, 'text-rose-700'],
          ['Concepts understood', report.concepts_understood, 'text-emerald-700'],
          ['Concepts to review', report.concepts_to_review, 'text-indigo-700'],
          ['Personalized recommendations', report.recommendations, 'text-slate-700'],
        ].map(([title, items, color]) => (
          <section key={title} className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className={`text-sm font-bold ${color}`}>{title}</h3>
            {items?.length ? (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
                {items.map((item, index) => <li key={`${title}-${index}`}>{item}</li>)}
              </ul>
            ) : <p className="mt-2 text-xs text-slate-500">None identified from the recorded answers.</p>}
          </section>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">Questions and answers</h3>
        <div className="mt-3 space-y-4">
          {(report.answer_evaluations || []).map((item, index) => (
            <div key={`${index}-${item.question}`} className="rounded-xl bg-slate-50 p-4">
              <p className="text-[11px] font-semibold uppercase text-indigo-600">Question {index + 1}</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{item.question}</p>
              <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{item.answer}</p>
              <div className="mt-3 border-t border-slate-200 pt-3 text-xs leading-relaxed text-slate-600">
                <p><span className="font-semibold text-slate-800">Examiner feedback:</span> {item.evaluation?.feedback}</p>
                <p className="mt-1"><span className="font-semibold text-slate-800">Answer evidence:</span> {item.evaluation?.answer_score ?? '—'} / 100</p>
                {item.evaluation?.gaps?.length > 0 && (
                  <p className="mt-1"><span className="font-semibold text-slate-800">Gaps:</span> {item.evaluation.gaps.join('; ')}</p>
                )}
              </div>
            </div>
          ))}
          {!(report.answer_evaluations || []).length && (
            <p className="text-sm text-slate-500">No answers were recorded in this attempt.</p>
          )}
        </div>
      </section>
    </div>
  );
}

export default function AIViva() {
  const [topics, setTopics] = useState([]);
  const [subjectId, setSubjectId] = useState('');
  const [conceptId, setConceptId] = useState('');
  const [difficulty, setDifficulty] = useState('Beginner');
  const [duration, setDuration] = useState(5);
  const [session, setSession] = useState(null);
  const [history, setHistory] = useState([]);
  const [viewingReport, setViewingReport] = useState(null);
  const [answer, setAnswer] = useState('');
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState('');
  const [micError, setMicError] = useState('');
  const recognitionRef = useRef(null);
  const timerEndedRef = useRef(false);
  const studentId = localStorage.getItem('cognimesh_student_id');

  const selectedSubject = topics.find((subject) => String(subject.id) === subjectId);
  const concepts = useMemo(
    () => selectedSubject?.modules.flatMap((module) =>
      module.topics.map((topic) => ({ ...topic, moduleTitle: module.title }))
    ) || [],
    [selectedSubject]
  );
  const selectedConcept = concepts.find((concept) => String(concept.id) === conceptId);
  const activeTurn = session?.conversation?.[session.conversation.length - 1];
  const reportSession = viewingReport || (session?.status === 'completed' ? session : null);
  const sessionStartedAt = session?.started_at;
  const sessionDuration = session?.duration_minutes;
  const sessionStatus = session?.status;

  const refreshHistory = useCallback(async () => {
    const data = await getVivaHistory(studentId);
    setHistory(data.sessions || []);
  }, [studentId]);

  useEffect(() => {
    let active = true;
    Promise.all([getVivaTopics(), getVivaHistory(studentId)])
      .then(([topicData, historyData]) => {
        if (!active) return;
        const subjects = topicData.subjects || [];
        setTopics(subjects);
        setSubjectId(subjects[0] ? String(subjects[0].id) : '');
        setConceptId(subjects[0]?.modules[0]?.topics[0] ? String(subjects[0].modules[0].topics[0].id) : '');
        setHistory(historyData.sessions || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load AI Viva.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [studentId]);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
  }, []);

  const stopVoice = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setListening(false);
  }, []);

  const speakQuestion = (question) => {
    if (!window.speechSynthesis || !question) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(question);
    utterance.lang = 'en-IN';
    utterance.rate = 0.94;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const finishViva = useCallback(async () => {
    if (!session || session.status !== 'in_progress' || ending) return;
    stopVoice();
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setEnding(true);
    setError('');
    try {
      const completed = await endViva(session.session_id, studentId);
      setSession(completed);
      setViewingReport(null);
      await refreshHistory();
    } catch (requestError) {
      setError(requestError.message || 'Unable to finish AI Viva.');
    } finally {
      setEnding(false);
    }
  }, [ending, refreshHistory, session, stopVoice, studentId]);

  useEffect(() => {
    if (!sessionStartedAt || sessionStatus !== 'in_progress') return undefined;
    const updateRemaining = () => {
      const deadline = new Date(sessionStartedAt).getTime() + sessionDuration * 60 * 1000;
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemainingSeconds(remaining);
      if (remaining === 0 && !ending && !submitting && !timerEndedRef.current) {
        timerEndedRef.current = true;
        finishViva();
      }
    };
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [ending, finishViva, sessionDuration, sessionStartedAt, sessionStatus, submitting]);

  const handleStart = async () => {
    if (!studentId) {
      setError('Choose Student Portal from Login first so this viva can be saved to your student history.');
      return;
    }
    if (!conceptId) {
      setError('Select a taught topic before starting the viva.');
      return;
    }
    setSubmitting(true);
    setError('');
    setViewingReport(null);
    try {
      const started = await startViva({
        studentId,
        conceptId,
        difficulty,
        durationMinutes: duration,
      });
      timerEndedRef.current = false;
      setRemainingSeconds(duration * 60);
      setSession(started);
      setAnswer('');
      speakQuestion(started.conversation?.[0]?.question);
    } catch (requestError) {
      setError(requestError.message || 'Unable to start AI Viva.');
    } finally {
      setSubmitting(false);
    }
  };

  const startListening = () => {
    setMicError('');
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMicError('Speech recognition is not supported in this browser. Type your answer instead.');
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        const text = Array.from(event.results).map((result) => result[0].transcript).join(' ');
        setAnswer(text);
      };
      recognition.onerror = (event) => {
        setMicError(`Microphone error: ${event.error}. You can type your answer instead.`);
        setListening(false);
      };
      recognition.onend = () => setListening(false);
      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setMicError('Could not start speech recognition. Check microphone permission or type your answer.');
    }
  };

  const handleSubmitAnswer = async (event) => {
    event.preventDefault();
    if (!answer.trim() || !session || submitting) return;
    stopVoice();
    setSubmitting(true);
    setError('');
    try {
      const result = await submitVivaAnswer(session.session_id, studentId, answer.trim());
      if (result.status === 'completed') {
        setSession(result);
        await refreshHistory();
      } else {
        setSession((current) => ({ ...current, conversation: result.conversation, difficulty: result.difficulty }));
        speakQuestion(result.next_question);
      }
      setAnswer('');
    } catch (requestError) {
      setError(requestError.message || 'Unable to submit your answer.');
    } finally {
      setSubmitting(false);
    }
  };

  const openReport = async (sessionId) => {
    setError('');
    try {
      setViewingReport(await getVivaReport(sessionId, studentId));
    } catch (requestError) {
      setError(requestError.message || 'Unable to open viva report.');
    }
  };

  const timeLabel = `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-5 sm:p-7">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <GraduationCap className="h-4 w-4" /> Oral examination practice
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">AI Viva</h1>
          <p className="mt-1 text-sm text-slate-500">Test your understanding of topics from your uploaded syllabus.</p>
        </div>
        {session?.status === 'in_progress' && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-indigo-100 bg-white px-4 py-2 text-sm font-bold text-indigo-700">
            <Clock3 className="h-4 w-4" /> {timeLabel} remaining
          </div>
        )}
      </header>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          <LoaderCircle className="h-4 w-4 animate-spin" /> Loading topics and saved reports...
        </div>
      ) : reportSession ? (
        <div className="space-y-4">
          {viewingReport && (
            <button onClick={() => setViewingReport(null)} className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:text-indigo-900">
              <ArrowLeft className="h-4 w-4" /> Back to AI Viva
            </button>
          )}
          <Report session={reportSession} />
        </div>
      ) : session?.status === 'in_progress' ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
          <section className="space-y-5">
            <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-indigo-800 p-6 text-white">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200">{session.subject} · {session.module}</p>
                  <h2 className="mt-1 text-xl font-bold">{session.topic}</h2>
                </div>
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs">{session.difficulty}</span>
              </div>
              <div className="mt-6 rounded-xl border border-white/15 bg-white/10 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold text-indigo-200"><Sparkles className="h-4 w-4" /> Current question</p>
                <p className="mt-2 text-lg font-medium leading-relaxed">{activeTurn?.question}</p>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-indigo-100">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${listening ? 'bg-rose-500/25 text-rose-100' : 'bg-white/10'}`}>
                  <span className={`h-2 w-2 rounded-full ${listening ? 'animate-pulse bg-rose-300' : 'bg-emerald-300'}`} />
                  {listening ? 'Listening' : speaking ? 'Examiner speaking' : 'Ready'}
                </span>
                <button onClick={() => speakQuestion(activeTurn?.question)} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 hover:bg-white/20">
                  <Volume2 className="h-3.5 w-3.5" /> Read question aloud
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmitAnswer} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <label htmlFor="viva-answer" className="text-sm font-bold text-slate-900">Your answer</label>
              <textarea
                id="viva-answer"
                rows={4}
                maxLength={4000}
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder="Explain your reasoning in your own words, or use the microphone..."
                className="mt-2 w-full resize-y rounded-xl border border-slate-200 p-3 text-sm leading-relaxed outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {!listening ? (
                  <button type="button" onClick={startListening} className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 px-3.5 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">
                    <Mic className="h-4 w-4" /> Speak answer
                  </button>
                ) : (
                  <button type="button" onClick={stopVoice} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-3.5 py-2.5 text-xs font-semibold text-white">
                    <MicOff className="h-4 w-4" /> Stop listening
                  </button>
                )}
                <button type="submit" disabled={!answer.trim() || submitting} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                  {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {submitting ? 'Evaluating answer...' : 'Submit answer'}
                </button>
                <button type="button" onClick={finishViva} disabled={ending} className="ml-auto inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">
                  <Square className="h-3.5 w-3.5" /> {ending ? 'Finishing...' : 'End viva'}
                </button>
              </div>
              {micError && <p className="mt-2 text-xs text-amber-700">{micError}</p>}
            </form>

          </section>

          <aside className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900"><BookOpen className="h-4 w-4 text-indigo-600" /> Conversation transcript</h3>
            <div className="mt-4 max-h-[650px] space-y-4 overflow-y-auto pr-1">
              {session.conversation.map((turn, index) => (
                <div key={`${index}-${turn.question}`} className="space-y-2 border-b border-slate-100 pb-4 last:border-0">
                  <p className="text-xs font-semibold text-indigo-700">Examiner · Question {index + 1}</p>
                  <p className="text-sm leading-relaxed text-slate-800">{turn.question}</p>
                  {turn.answer && (
                    <>
                      <p className="pt-1 text-xs font-semibold text-slate-500">You</p>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{turn.answer}</p>
                      {turn.evaluation && <p className="rounded-lg bg-indigo-50 p-2.5 text-xs leading-relaxed text-indigo-900">{turn.evaluation.feedback}</p>}
                    </>
                  )}
                </div>
              ))}
            </div>
          </aside>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-bold text-slate-900">Prepare your viva</h2>
            <p className="mt-1 text-sm text-slate-500">Choose a subject and topic from the active syllabus, then set the examination level and time.</p>
            {!topics.length ? (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                No syllabus topics are available yet. Upload and process a syllabus before starting a viva.
              </div>
            ) : (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700">
                  Subject
                  <select value={subjectId} onChange={(event) => {
                    const nextSubject = topics.find((item) => String(item.id) === event.target.value);
                    setSubjectId(event.target.value);
                    setConceptId(nextSubject?.modules[0]?.topics[0] ? String(nextSubject.modules[0].topics[0].id) : '');
                  }} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal">
                    {topics.map((subject) => <option key={subject.id} value={subject.id}>{subject.title}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Taught topic
                  <select value={conceptId} onChange={(event) => setConceptId(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal" disabled={!concepts.length}>
                    {concepts.map((concept) => <option key={concept.id} value={concept.id}>{concept.moduleTitle} · {concept.title}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Difficulty
                  <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal">
                    {DIFFICULTIES.map((value) => <option key={value}>{value}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Duration
                  <select value={duration} onChange={(event) => setDuration(Number(event.target.value))} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal">
                    {DURATIONS.map((value) => <option key={value} value={value}>{value} minutes</option>)}
                  </select>
                </label>
              </div>
            )}
            {selectedConcept && (
              <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                <span className="font-semibold text-slate-800">{selectedConcept.title}</span>
                {selectedConcept.description && <> — {selectedConcept.description}</>}
              </div>
            )}
            <button onClick={handleStart} disabled={!topics.length || !conceptId || submitting} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50">
              {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />}
              {submitting ? 'Preparing first question...' : 'Start AI Viva'}
            </button>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-400">Voice uses your browser’s speech recognition and synthesis. No raw audio is saved; transcript and evaluation are stored with your viva report.</p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900"><History className="h-4 w-4 text-indigo-600" /> Past viva reports</h2>
            {history.length ? (
              <div className="mt-4 space-y-2">
                {history.map((item) => (
                  <button key={item.session_id} onClick={() => openReport(item.session_id)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 text-left hover:border-indigo-200 hover:bg-indigo-50/40">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-slate-800">{item.topic}</span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500">{item.subject} · {formatTimestamp(item.completed_at)}</span>
                    </span>
                    <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1.5 text-center">
                      <span className="block text-sm font-bold text-slate-900">{item.score ?? '—'}</span>
                      <span className="text-[10px] text-slate-500">{item.grade ?? 'Report'}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-500">Your completed viva reports will appear here.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
