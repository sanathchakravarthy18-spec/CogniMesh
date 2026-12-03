import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, Square, XCircle, Send, CheckCircle2, Keyboard } from 'lucide-react';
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
  const [status, setStatus] = useState('idle'); // idle | listening | transcript_review | teach_back_pending | completed | cancelled
  const [inputMode, setInputMode] = useState('voice');
  const [transcript, setTranscript] = useState('');
  const [tutorReply, setTutorReply] = useState(null);
  const [teachBack, setTeachBack] = useState('');
  const [evaluation, setEvaluation] = useState(null);
  const [micError, setMicError] = useState('');
  const [savedConfirmed, setSavedConfirmed] = useState(false);

  const streamRef = useRef(null);
  const recognitionRef = useRef(null);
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
    if (!teachBack.trim()) return;
    const concept = concepts.find((c) => c.concept_id === conceptId);
    const evalRes = await evaluateTeachBack({ conceptId, teachBackText: teachBack });
    setEvaluation(evalRes);

    const saved = await completeVoiceSession({
      concept_id: conceptId,
      concept_title: concept?.title || conceptId,
      language_code: language,
      input_mode: inputMode,
      transcript_text: transcript,
      transcript_confirmed: true,
      teach_back_text: teachBack,
      evaluation_json: evalRes,
      learning_summary: evalRes.strengths,
    });
    if (saved?.saved !== false) {
      setSavedConfirmed(true);
      setStatus('completed');
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Voice Learning Agent · Learning Companion
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Conversational Concept Walkthrough & Teach-Back
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            No background recording · Raw audio is not stored · Typed fallback always available
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
          State: {status}
        </span>
      </div>

      {/* Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-2xs">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Target Concept
            </label>
            <select
              value={conceptId}
              onChange={(e) => setConceptId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {concepts.map((c) => (
                <option key={c.concept_id} value={c.concept_id}>
                  {c.concept_id} — {c.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Configured Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
            >
              <Mic className="w-4 h-4" /> Start Voice Session
            </button>
          ) : (
            <button
              onClick={handleStopMic}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-medium hover:bg-rose-700"
            >
              <Square className="w-4 h-4" /> Stop Recording
            </button>
          )}

          <button
            onClick={handleSwitchToTyped}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            <Keyboard className="w-4 h-4" /> Use Typed Input
          </button>

          {status !== 'idle' && status !== 'completed' && (
            <button
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-rose-600 text-sm font-medium hover:bg-rose-50"
            >
              <XCircle className="w-4 h-4" /> Cancel Session
            </button>
          )}
        </div>

        {status === 'listening' && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
            Microphone Active — Listening... Speak your question, then click Stop.
          </div>
        )}

        {micError && <p className="text-xs text-amber-700">{micError}</p>}
      </div>

      {/* Transcript Review & Confirmation */}
      {(status === 'transcript_review' || status === 'listening' || tutorReply) && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-2xs">
          <label className="block text-sm font-bold text-slate-900">
            1. Review & Confirm Your Question ({inputMode === 'voice' ? 'Editable Transcript' : 'Typed Mode'})
          </label>
          <textarea
            rows={3}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Ask your question about this concept..."
            className="w-full rounded-lg border border-slate-300 p-3 text-sm"
          />
          {!tutorReply && (
            <button
              onClick={handleConfirmTranscript}
              disabled={!transcript.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
            >
              <Send className="w-4 h-4" /> Confirm & Ask Tutor
            </button>
          )}
        </div>
      )}

      {/* Tutor Explanation + Teach-Back */}
      {tutorReply && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-2xs">
          <h2 className="text-sm font-bold text-indigo-700 uppercase">
            2. AI Tutor Response & Teach-Back Prompt
          </h2>
          <p className="text-sm text-slate-800">{tutorReply.explanation}</p>
          <div className="p-3 rounded-lg bg-indigo-50/70 border border-indigo-200 text-sm text-slate-800">
            <strong>Example:</strong> {tutorReply.example}
          </div>
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-slate-900">
            <strong>Teach-Back Question:</strong> {tutorReply.teach_back_question}
          </div>

          <textarea
            rows={3}
            value={teachBack}
            onChange={(e) => setTeachBack(e.target.value)}
            placeholder="Explain this idea in your own words..."
            className="w-full rounded-lg border border-slate-300 p-3 text-sm"
          />

          {!evaluation && (
            <button
              onClick={handleSubmitTeachBack}
              disabled={!teachBack.trim()}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
            >
              Submit Teach-Back & Save Session
            </button>
          )}
        </div>
      )}

      {/* Evaluation & Persistence Confirmation */}
      {evaluation && (
        <div className="bg-white border border-emerald-200 rounded-xl p-5 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">3. Teach-Back Evaluation</h3>
            {savedConfirmed && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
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
          <button
            onClick={() => navigate('/replay')}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
          >
            View in Cognitive Replay
          </button>
        </div>
      )}
    </div>
  );
}