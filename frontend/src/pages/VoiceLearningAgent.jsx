import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  XCircle,
  Send,
  Keyboard,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  getConcepts,
  getVoiceTutorResponse,
  completeVoiceSession,
} from '../services/api';
import TeachBackStudio from '../components/TeachBackStudio';

const LANGUAGE_NAMES = {
  'en-IN': 'English',
  'kn-IN': 'Kannada',
  'hi-IN': 'Hindi',
};

function cleanTextForSpeech(text) {
  return text
    // Remove code blocks and inline code formatting
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')

    // Remove URLs
    .replace(/https?:\/\/\S+/gi, ' ')

    // Remove Markdown headings, bullets and formatting
    .replace(/#{1,6}\s*/g, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/[*_~]/g, '')

    // Remove common symbols and decorative characters,
    // while preserving letters from English, Kannada and Hindi.
    .replace(/[^\p{L}\p{N}\s.,!?;:'"()-]/gu, ' ')

    // Normalize whitespace
    .replace(/\s+/g, ' ')
    .trim();
}

export default function VoiceLearningAgent() {
  const [concepts, setConcepts] = useState([]);
  const [conceptId, setConceptId] = useState('');
  const [language, setLanguage] = useState('en-IN');
  const [status, setStatus] = useState('idle');
  const [transcript, setTranscript] = useState('');
  const [tutorReply, setTutorReply] = useState('');
  const [micError, setMicError] = useState('');
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [savingSession, setSavingSession] = useState(false);
  const [sessionMessage, setSessionMessage] = useState('');

  const recognitionRef = useRef(null);

  useEffect(() => {
    getConcepts()
      .then((data) => {
        const availableConcepts = Array.isArray(data) ? data : [];
        setConcepts(availableConcepts);
      })
      .catch(() => setConcepts([]));

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }

      window.speechSynthesis?.cancel();
    };
  }, []);

  const releaseMic = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}

      recognitionRef.current = null;
    }
  };

  const handleStartVoice = () => {
    setMicError('');
    setApiError('');
    setTutorReply('');
    setTranscript('');

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMicError(
        'Speech recognition is not supported in this browser. Use Google Chrome or type your question.'
      );
      setStatus('transcript_review');
      return;
    }

    try {
      const recognition = new SpeechRecognition();

      // Microphone recognizes the selected language.
      recognition.lang = language;
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        const text = Array.from(event.results)
          .map((result) => result[0].transcript)
          .join(' ');

        setTranscript(text);
      };

      recognition.onerror = (event) => {
        setMicError(
          `Microphone error: ${event.error}. You can type your question instead.`
        );
        setStatus('transcript_review');
      };

      recognition.onend = () => {
        setStatus((current) =>
          current === 'listening' ? 'transcript_review' : current
        );
      };

      recognitionRef.current = recognition;
      setStatus('listening');
      recognition.start();
    } catch {
      setMicError(
        'Could not start speech recognition. Please use typed input.'
      );
      setStatus('transcript_review');
    }
  };

  const handleStopMic = () => {
    releaseMic();
    setStatus('transcript_review');
  };

  const handleSwitchToTyped = () => {
    releaseMic();
    setStatus('transcript_review');
    setMicError('');
  };

  const handleCancel = () => {
    releaseMic();
    window.speechSynthesis?.cancel();

    setSpeaking(false);
    setStatus('idle');
    setTranscript('');
    setTutorReply('');
    setApiError('');
    setMicError('');
  };

  const handleConfirmTranscript = async () => {
    if (!transcript.trim()) return;

    releaseMic();
    setLoading(true);
    setApiError('');
    setTutorReply('');

    window.speechSynthesis?.cancel();
    setSpeaking(false);

    try {
      const result = await getVoiceTutorResponse({
        transcript: transcript.trim(),
        language,
      });

      setTutorReply(
        result.response || 'The tutor returned an empty response.'
      );

      setStatus('teach_back_pending');
    } catch (error) {
      setApiError(
        error.message || 'Something went wrong. Please try again.'
      );
      setStatus('transcript_review');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteSession = async () => {
    if (!tutorReply) return;
    setSavingSession(true);
    setSessionMessage('');
    try {
      await completeVoiceSession({
        session_id: globalThis.crypto.randomUUID(),
        concept_id: selectedConceptId || 'GENERAL',
        concept_title: selectedConcept?.title || 'General learning',
        language: LANGUAGE_NAMES[language] || 'English',
        input_mode: 'typed_or_transcript',
        confirmed_transcript: transcript,
        tutor_response: { response: tutorReply },
        teach_back: '',
        evaluation: {
          score: 0,
          summary: 'Voice tutor session completed.',
        },
        learning_summary: 'Student reviewed an AI tutor explanation.',
      });
      setSessionMessage('Voice learning session saved successfully.');
    } catch (error) {
      setSessionMessage(
        error.message || 'The voice learning session could not be saved.'
      );
    } finally {
      setSavingSession(false);
    }
  };

  // Read AI response using the selected language.
  const handleSpeak = () => {
    if (!tutorReply || !window.speechSynthesis) return;

    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    const cleanText = cleanTextForSpeech(tutorReply);

    if (!cleanText) {
      setApiError('There is no readable text in the AI response.');
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(cleanText);

    utterance.lang = language;
    utterance.rate = 0.9;
    utterance.pitch = 1;

    // Find a voice matching the selected language.
    const voices = window.speechSynthesis.getVoices();

    const matchingVoice = voices.find(
      (voice) =>
        voice.lang.toLowerCase() === language.toLowerCase()
    );

    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const selectedConceptId = concepts.some((item) => item.concept_id === conceptId)
    ? conceptId
    : concepts[0]?.concept_id || '';
  const selectedConcept = concepts.find((item) => item.concept_id === selectedConceptId) || null;

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">

      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#312E81] to-[#4F46E5] text-white p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
            <ShieldCheck className="w-3.5 h-3.5" />
            Explicit Mic Consent · No Raw Audio Stored
          </span>

          <h1 className="text-2xl font-bold mt-1">
            Voice Learning Agent
          </h1>

          <p className="text-xs text-indigo-100/80 mt-0.5">
            Ask questions using your voice or keyboard and learn with the AI tutor.
          </p>
        </div>

        <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/15 border border-white/20">
          State: {status}
        </span>
      </div>

      {/* Settings */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-sm">

        <div className="grid sm:grid-cols-2 gap-4">

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Target Concept
            </label>

            <select
              value={selectedConceptId}
              onChange={(e) => setConceptId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            >
              {concepts.map((concept) => (
                <option
                  key={concept.concept_id}
                  value={concept.concept_id}
                >
                  {concept.concept_id} — {concept.title}
                </option>
              ))}

              {concepts.length === 0 && (
                <option value="">
                  General concept
                </option>
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Select Learning Language
            </label>

            <select
              value={language}
              onChange={(e) => {
                window.speechSynthesis?.cancel();
                setSpeaking(false);
                setLanguage(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            >
              <option value="en-IN">English</option>
              <option value="kn-IN">Kannada</option>
              <option value="hi-IN">Hindi</option>
            </select>
          </div>

        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">

          {status !== 'listening' ? (
            <button
              onClick={handleStartVoice}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-semibold"
            >
              <Mic className="w-4 h-4" />
              Start Voice Session
            </button>
          ) : (
            <button
              onClick={handleStopMic}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold"
            >
              <Square className="w-4 h-4" />
              Stop Recording
            </button>
          )}

          <button
            onClick={handleSwitchToTyped}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold"
          >
            <Keyboard className="w-4 h-4" />
            Use Typed Input
          </button>

          {status !== 'idle' && (
            <button
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-600 text-xs font-semibold hover:bg-rose-50"
            >
              <XCircle className="w-4 h-4" />
              Cancel Session
            </button>
          )}

        </div>

        {status === 'listening' && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" />
            Listening... Speak your question, then click Stop Recording.
          </div>
        )}

        {micError && (
          <p className="text-xs text-amber-700 font-medium">
            {micError}
          </p>
        )}

      </div>

      <TeachBackStudio
        key={selectedConceptId}
        concept={selectedConcept}
        language={language}
      />

      {/* Question input */}
      {(status === 'transcript_review' || status === 'listening' || tutorReply) && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-3 shadow-sm">

          <label className="block text-sm font-bold text-slate-900">
            1. Review & Confirm Your Question
          </label>

          <textarea
            rows={3}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder={`Ask your question in ${LANGUAGE_NAMES[language]}...`}
            className="w-full rounded-xl border border-slate-200 p-3.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          />

          {!tutorReply && (
            <button
              onClick={handleConfirmTranscript}
              disabled={!transcript.trim() || loading || status === 'listening'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {loading ? 'Asking AI Tutor...' : 'Confirm & Ask Tutor'}
            </button>
          )}

          {apiError && (
            <p className="text-sm text-rose-600 font-medium">
              {apiError}
            </p>
          )}

        </div>
      )}

      {/* AI response */}
      {tutorReply && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-sm">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
              <Sparkles className="w-4 h-4" />
              2. AI Tutor Response
            </div>

            <button
              onClick={handleSpeak}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-indigo-200 text-indigo-700 text-xs font-semibold hover:bg-indigo-50"
            >
              {speaking ? (
                <>
                  <VolumeX className="w-4 h-4" />
                  Stop Speaking
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  Read Aloud
                </>
              )}
            </button>

          </div>

          <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200/80 text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
            {tutorReply}
          </div>

          <p className="text-xs text-slate-500">
            Selected speech language: {LANGUAGE_NAMES[language]}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCompleteSession}
              disabled={savingSession}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {savingSession ? 'Saving session...' : 'Complete & Save Session'}
            </button>
            {sessionMessage && (
              <p
                className={`text-xs font-medium ${
                  sessionMessage.includes('successfully')
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                }`}
              >
                {sessionMessage}
              </p>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
