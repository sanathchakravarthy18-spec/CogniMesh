import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mic,
  Square,
  XCircle,
  Send,
  CheckCircle2,
  Keyboard,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  getConcepts,
  getVoiceTutorResponse,
  evaluateTeachBack,
  completeVoiceSession,
} from '../services/api';

export default function VoiceLearningAgent() {
  const [concepts, setConcepts] = useState([]);
  const [conceptId, setConceptId] = useState('DSA-M2-C04');
  const [language, setLanguage] = useState('en-IN');
  const [status, setStatus] = useState('idle');
  const [inputMode, setInputMode] = useState('voice');
  const [transcript, setTranscript] = useState('');
  const [tutorReply, setTutorReply] = useState(null);
  const [teachBack, setTeachBack] = useState('');
  const [evaluation, setEvaluation] = useState(null);
  const [micError, setMicError] = useState('');
  const [savedConfirmed, setSavedConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [persistenceError, setPersistenceError] = useState('');

  const streamRef = useRef(null);
  const recognitionRef = useRef(null);
  const sessionIdRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    getConcepts().then(setConcepts);
    return () => releaseMic();
  }, []);

  const releaseMic = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const handleStartVoice = async () => {
    setMicError('');
    setSavedConfirmed(false);
    setInputMode('voice');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setStatus('listening');

      const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        rec.lang = language;
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (e) => {
          const text = Array.from(e.results)
            .map((r) => r[0].transcript)
            .join(' ');
          setTranscript(text);
        };
        rec.start();
        recognitionRef.current = rec;
      } else {
        setTranscript('How do AVL tree rotations keep search time balanced?');
      }
    } catch {
      setMicError('Microphone permission denied or unavailable. Switched to typed input.');
      setInputMode('text');
      setStatus('transcript_review');
    }
  };

  const handleStopMic = () => {
    releaseMic();
    setStatus('transcript_review');
  };

  const handleCancel = () => {
    releaseMic();
    setStatus('cancelled');
    setTutorReply(null);
    setEvaluation(null);
  };

  const handleSwitchToTyped = () => {
    releaseMic();
    setInputMode('text');
    setStatus('transcript_review');
  };

  const handleConfirmTranscript = async () => {
    if (!transcript.trim()) return;
    const concept = concepts.find((c) => c.concept_id === conceptId);
    const res = await getVoiceTutorResponse({
      conceptId,
      conceptTitle: concept?.title || conceptId,
      transcript,
      language,
    });
    setTutorReply(res);
    setStatus('teach_back_pending');
  };

  const handleSubmitTeachBack = async () => {
    if (!teachBack.trim() || saving || savedConfirmed) return;
    setSaving(true);
    setPersistenceError('');
    try {
      const evalRes = evaluation || await evaluateTeachBack({ conceptId, teachBackText: teachBack });
      setEvaluation(evalRes);
      if (!sessionIdRef.current) {
        sessionIdRef.current = globalThis.crypto?.randomUUID?.()
          || `voice-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      }

      await completeVoiceSession({
        session_id: sessionIdRef.current,
        concept_id: conceptId,
        language,
        input_mode: inputMode,
        confirmed_transcript: transcript,
        tutor_response: tutorReply,
        teach_back: teachBack,
        evaluation: evalRes,
        learning_summary: evalRes.learning_summary || evalRes.summary || evalRes.strengths || '',
      });
      setSavedConfirmed(true);
      setStatus('completed');
    } catch (saveError) {
      setPersistenceError(saveError.message || 'The learning session could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Dark-Indigo Studio Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#312E81] to-[#4F46E5] text-white p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
            <ShieldCheck className="w-3.5 h-3.5" /> Explicit Mic Consent · Zero Raw Audio Stored
          </span>
          <h1 className="text-2xl font-bold mt-1">Voice Learning Agent</h1>
          <p className="text-xs text-indigo-100/80 mt-0.5">
            Conversational concept walkthrough, editable transcript confirmation, and teach-back evaluation.
          </p>
        </div>
        <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/15 border border-white/20">
          State: {status}
        </span>
      </div>

      {/* Session Controls Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-2xs">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Target Concept
            </label>
            <select
              value={conceptId}
              onChange={(e) => setConceptId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              {concepts.map((c) => (
                <option key={c.concept_id} value={c.concept_id}>
                  {c.concept_id} — {c.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Configured Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="en-IN">English (India)</option>
              <option value="kn-IN">Kannada (Configured)</option>
              <option value="hi-IN">Hindi (Configured)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {status !== 'listening' ? (
            <button
              onClick={handleStartVoice}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-semibold shadow-sm hover:opacity-95 transition"
            >
              <Mic className="w-4 h-4" /> Start Voice Session
            </button>
          ) : (
            <button
              onClick={handleStopMic}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition"
            >
              <Square className="w-4 h-4" /> Stop Recording
            </button>
          )}

          <button
            onClick={handleSwitchToTyped}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
          >
            <Keyboard className="w-4 h-4" /> Use Typed Input
          </button>

          {status !== 'idle' && status !== 'completed' && (
            <button
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-600 text-xs font-semibold hover:bg-rose-50 transition"
            >
              <XCircle className="w-4 h-4" /> Cancel Session
            </button>
          )}
        </div>

        {status === 'listening' && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
            Microphone Active — Listening... Speak your question, then click Stop.
          </div>
        )}

        {micError && <p className="text-xs text-amber-700 font-medium">{micError}</p>}
      </div>

      {/* Step 1: Transcript Review */}
      {(status === 'transcript_review' || status === 'listening' || tutorReply) && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-3 shadow-2xs">
          <label className="block text-sm font-bold text-slate-900">
            1. Review & Confirm Your Question ({inputMode === 'voice' ? 'Editable Transcript' : 'Typed Mode'})
          </label>
          <textarea
            rows={3}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Ask your question about this concept..."
            className="w-full rounded-xl border border-slate-200 p-3.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          />
          {!tutorReply && (
            <button
              onClick={handleConfirmTranscript}
              disabled={!transcript.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 transition"
            >
              <Send className="w-4 h-4" /> Confirm & Ask Tutor
            </button>
          )}
        </div>
      )}

      {/* Step 2: Tutor Reply & Teach-Back */}
      {tutorReply && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
            <Sparkles className="w-4 h-4" /> 2. AI Tutor Response & Teach-Back Prompt
          </div>
          <p className="text-sm text-slate-800 leading-relaxed">{tutorReply.explanation}</p>
          <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 text-sm text-slate-800">
            <strong>Analogy:</strong> {tutorReply.example}
          </div>
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-slate-900">
            <strong>Teach-Back Question:</strong> {tutorReply.teach_back_question}
          </div>

          <textarea
            rows={3}
            value={teachBack}
            onChange={(e) => setTeachBack(e.target.value)}
            placeholder="Explain this idea back in your own words..."
            className="w-full rounded-xl border border-slate-200 p-3.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          />

          {!savedConfirmed && (
            <button
              onClick={handleSubmitTeachBack}
              disabled={!teachBack.trim() || saving}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition"
            >
              {saving
                ? 'Saving Session...'
                : evaluation
                  ? 'Retry Session Save'
                  : 'Submit Teach-Back & Save Session'}
            </button>
          )}
        </div>
      )}

      {/* Step 3: Evaluation & Persistence */}
      {evaluation && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-6 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">3. Teach-Back Evaluation</h3>
            {savedConfirmed && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                <CheckCircle2 className="w-4 h-4" /> Saved to Cognitive Replay
              </span>
            )}
          </div>
          <ul className="text-sm text-slate-700 space-y-1.5">
            <li><strong>Strengths:</strong> {evaluation.strengths}</li>
            <li><strong>Missing ideas:</strong> {evaluation.missing_ideas}</li>
            <li><strong>Possible misconception:</strong> {evaluation.possible_misconception}</li>
            <li><strong>Next step:</strong> {evaluation.next_step}</li>
          </ul>
          {persistenceError && (
            <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
              Save not confirmed: {persistenceError}
            </p>
          )}
          <button
            onClick={() => navigate('/replay')}
            className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
          >
            View in Cognitive Replay
          </button>
        </div>
      )}
    </div>
  );
}