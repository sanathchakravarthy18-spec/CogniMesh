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
  evaluateTeachBack,
  completeVoiceSession,
} from '../services/api';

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
  const [conceptId, setConceptId] = useState('DSA-M2-C04');
  const [language, setLanguage] = useState('en-IN');
  const [status, setStatus] = useState('idle');
  const [inputMode, setInputMode] = useState('voice');
  const [transcript, setTranscript] = useState('');
  const [tutorReply, setTutorReply] = useState('');
  const [teachBack, setTeachBack] = useState('');
  const [teachBackInputMode, setTeachBackInputMode] = useState('text');
  const [teachBackListening, setTeachBackListening] = useState(false);
  const [micError, setMicError] = useState('');
  const [apiError, setApiError] = useState('');
  const [teachBackError, setTeachBackError] = useState('');
  const [teachBackVoiceError, setTeachBackVoiceError] = useState('');
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [teachBackResult, setTeachBackResult] = useState(null);
  const [savedConfirmed, setSavedConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [persistenceError, setPersistenceError] = useState('');

  const recognitionRef = useRef(null);
  const sessionIdRef = useRef(null);
  const teachBackRecognitionRef = useRef(null);
  const teachBackEvaluation = teachBackResult?.evaluation;

  useEffect(() => {
    getConcepts()
      .then((data) => setConcepts(Array.isArray(data) ? data : []))
      .catch(() => setConcepts([]));

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }

      if (teachBackRecognitionRef.current) {
        teachBackRecognitionRef.current.stop();
      }

      window.speechSynthesis?.cancel();
    };
  }, []);

  // Stop speech whenever the selected language changes.
  useEffect(() => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, [language]);

  const releaseMic = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}

      recognitionRef.current = null;
    }
  };

  const releaseTeachBackMic = () => {
    if (teachBackRecognitionRef.current) {
      try {
        teachBackRecognitionRef.current.stop();
      } catch {}

      teachBackRecognitionRef.current = null;
    }

    setTeachBackListening(false);
  };

  // Forget any earlier save so a new session gets its own session id.
  const resetSaveState = () => {
    sessionIdRef.current = null;
    setSavedConfirmed(false);
    setSaving(false);
    setPersistenceError('');
  };

  const handleStartTeachBackVoice = () => {
    setTeachBackVoiceError('');
    releaseMic();

    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setTeachBackVoiceError(
        'Speech recognition is not supported here. Type your explanation instead.'
      );
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = language;
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        const recognizedText = Array.from(event.results)
          .map((result) => result[0].transcript)
          .join(' ')
          .trim();

        if (recognizedText) {
          setTeachBack(recognizedText);
          setTeachBackInputMode('voice_transcript');
          setTeachBackResult(null);
        }
      };

      recognition.onerror = (event) => {
        setTeachBackVoiceError(
          `Voice transcription failed: ${event.error}. You can type your explanation instead.`
        );
        setTeachBackListening(false);
      };

      recognition.onend = () => {
        teachBackRecognitionRef.current = null;
        setTeachBackListening(false);
      };

      teachBackRecognitionRef.current = recognition;
      setTeachBackListening(true);
      recognition.start();
    } catch {
      teachBackRecognitionRef.current = null;
      setTeachBackListening(false);
      setTeachBackVoiceError(
        'Could not start voice transcription. Please type your explanation instead.'
      );
    }
  };

  const handleStopTeachBackVoice = () => {
    releaseTeachBackMic();
  };

  const handleStartVoice = () => {
    releaseTeachBackMic();
    resetSaveState();
    setTeachBackError('');
    setTeachBackVoiceError('');
    setTeachBackInputMode('text');
    setTeachBackResult(null);
    setMicError('');
    setApiError('');
    setTutorReply('');
    setTeachBack('');
    setTranscript('');
    setInputMode('voice');

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMicError(
        'Speech recognition is not supported in this browser. Use Google Chrome or type your question.'
      );
      setInputMode('text');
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
      setInputMode('text');
      setStatus('transcript_review');
    }
  };

  const handleStopMic = () => {
    releaseMic();
    setStatus('transcript_review');
  };

  const handleSwitchToTyped = () => {
    releaseMic();
    setInputMode('text');
    setStatus('transcript_review');
    setMicError('');
  };

  const handleCancel = () => {
    releaseMic();
    releaseTeachBackMic();
    resetSaveState();
    window.speechSynthesis?.cancel();

    setSpeaking(false);
    setStatus('idle');
    setTranscript('');
    setTutorReply('');
    setTeachBack('');
    setTeachBackInputMode('text');
    setTeachBackError('');
    setTeachBackVoiceError('');
    setTeachBackResult(null);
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

  // Save the finished session (learning evidence for the learning record).
  const saveLearningSession = async (evaluationResult) => {
    setSaving(true);
    setPersistenceError('');

    try {
      if (!sessionIdRef.current) {
        sessionIdRef.current =
          globalThis.crypto?.randomUUID?.() ||
          `voice-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      }

      await completeVoiceSession({
        session_id: sessionIdRef.current,
        concept_id: conceptId,
        language,
        input_mode: inputMode,
        confirmed_transcript: transcript,
        tutor_response: tutorReply,
        teach_back: teachBack,
        evaluation: evaluationResult,
        learning_summary:
          evaluationResult?.evaluation?.personalized_feedback || '',
      });

      setSavedConfirmed(true);
      setStatus('completed');
    } catch (saveError) {
      setPersistenceError(
        saveError.message || 'The learning session could not be saved.'
      );
    } finally {
      setSaving(false);
    }
  };

  // Submit explanation to the Teach-Back evaluator, then save the session.
  const handleEvaluateTeachBack = async () => {
    if (!teachBack.trim()) {
      setTeachBackError(
        'Please explain the concept before submitting.'
      );
      return;
    }

    if (evaluating || saving || savedConfirmed) return;

    setTeachBackError('');
    setPersistenceError('');

    let result = teachBackResult;

    // Only ask the AI again if there is no evaluation for this explanation yet.
    if (!result) {
      setEvaluating(true);

      try {
        const selectedConcept = concepts.find(
          (concept) => concept.concept_id === conceptId
        );

        const conceptName =
          selectedConcept?.title || conceptId;

        result = await evaluateTeachBack({
          conceptId,
          concept: conceptName,
          referenceExplanation: tutorReply,
          teachBackText: teachBack.trim(),
          inputMode: teachBackInputMode,
          language: LANGUAGE_NAMES[language] || 'English',
        });

        setTeachBackResult(result);
        setStatus('evaluation_complete');
      } catch (error) {
        setTeachBackError(
          error.message ||
          'Could not evaluate your explanation.'
        );
        setEvaluating(false);
        return;
      }

      setEvaluating(false);
    }

    await saveLearningSession(result);
  };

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
              value={conceptId}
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
                <option value="DSA-M2-C04">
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
              onChange={(e) => setLanguage(e.target.value)}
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

          {/* Teach Back */}
          <div className="space-y-3">

            <label className="block text-sm font-bold text-slate-900">
              3. Teach-Back Check
            </label>

            <p className="text-xs text-slate-500">
              Explain the concept in your own words. Gemini evaluates the ideas
              you understood, not whether you used the exact same wording.
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={
                  teachBackListening
                    ? handleStopTeachBackVoice
                    : handleStartTeachBackVoice
                }
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold ${
                  teachBackListening
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-indigo-200 text-indigo-700 hover:bg-indigo-50'
                }`}
              >
                {teachBackListening ? (
                  <>
                    <Square className="w-4 h-4" />
                    Stop explanation recording
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    Dictate explanation
                  </>
                )}
              </button>
              <span className="text-xs text-slate-500">
                You can also type or edit the transcript below.
              </span>
            </div>

            {teachBackListening && (
              <p
                role="status"
                className="text-xs font-medium text-rose-700"
              >
                Listening for your explanation...
              </p>
            )}

            <textarea
              rows={4}
              value={teachBack}
              onChange={(event) => {
                setTeachBack(event.target.value);
                setTeachBackInputMode('text');
                setTeachBackResult(null);
              }}
              placeholder="Explain what you learned..."
              disabled={evaluating || saving || savedConfirmed}
              className="w-full rounded-xl border border-slate-200 p-3.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />

            {!savedConfirmed && (
              <button
                onClick={handleEvaluateTeachBack}
                disabled={
                  !teachBack.trim() ||
                  evaluating ||
                  saving ||
                  teachBackListening
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-semibold disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                {evaluating
                  ? 'Analysing Your Explanation...'
                  : saving
                    ? 'Saving Session...'
                    : teachBackResult && persistenceError
                      ? 'Retry Session Save'
                      : 'Submit My Explanation'}
              </button>
            )}

            {teachBackError && (
              <p className="text-sm text-rose-600 font-medium">
                {teachBackError}
              </p>
            )}

            {teachBackVoiceError && (
              <p role="alert" className="text-sm text-amber-700 font-medium">
                {teachBackVoiceError}
              </p>
            )}

          </div>

        </div>
      )}


      {teachBackEvaluation && (
        <section className="bg-white rounded-2xl border border-indigo-200 p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-indigo-700">
                <Sparkles className="w-5 h-5" />
                <h2 className="font-bold text-lg">
                  Teach-Back Evaluation
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Conceptual understanding · {teachBackResult.attempt.input_mode ===
                'voice_transcript'
                  ? 'voice transcript'
                  : 'typed explanation'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full bg-indigo-50 text-indigo-800 ring-2 ring-indigo-100">
                <span className="text-xl font-bold leading-none">
                  {teachBackEvaluation.score}
                </span>
                <span className="mt-1 text-[10px]">/ 100</span>
              </div>
              <div>
                <p className="text-xs text-slate-500">Understanding</p>
                <p className="font-bold capitalize text-slate-900">
                  {teachBackEvaluation.understanding_level.replaceAll('_', ' ')}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              ['Conceptual accuracy', teachBackEvaluation.conceptual_accuracy],
              ['Completeness', teachBackEvaluation.completeness],
              ['Clarity', teachBackEvaluation.clarity],
            ].map(([label, score]) => (
              <div
                key={label}
                className="rounded-xl border border-slate-100 bg-slate-50 p-3"
              >
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-1 font-bold text-slate-900">{score}/100</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4">
            <h3 className="text-sm font-bold text-indigo-950">
              Personalized feedback
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-800">
              {teachBackEvaluation.personalized_feedback}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {[
              [
                'What you explained correctly',
                teachBackEvaluation.what_was_explained_correctly,
                'text-emerald-800',
              ],
              [
                'Important ideas understood',
                teachBackEvaluation.important_points_understood,
                'text-emerald-800',
              ],
              [
                'What is missing',
                teachBackEvaluation.missing_concepts,
                'text-amber-800',
              ],
              [
                'Incorrect understanding',
                teachBackEvaluation.incorrect_understanding,
                'text-rose-800',
              ],
              [
                'Suggestions for improvement',
                teachBackEvaluation.suggestions_for_improvement,
                'text-indigo-800',
              ],
            ].map(([heading, items, color]) => (
              <div
                key={heading}
                className="rounded-xl border border-slate-100 p-4"
              >
                <h3 className={`text-sm font-bold ${color}`}>{heading}</h3>
                {items.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                    {items.map((item, index) => (
                      <li key={`${heading}-${index}`}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">
                    No specific points to add here.
                  </p>
                )}
              </div>
            ))}
          </div>

          {teachBackEvaluation.misconception_analysis.misconception_detected ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
              <h3 className="text-sm font-bold text-rose-900">
                Misconception to work on
              </h3>
              <p className="mt-1 text-sm text-rose-900">
                {teachBackEvaluation.misconception_analysis.misconception}
              </p>
              {teachBackEvaluation.misconception_analysis.evidence && (
                <p className="mt-2 text-xs text-rose-800">
                  Evidence from your explanation:{' '}
                  “{teachBackEvaluation.misconception_analysis.evidence}”
                </p>
              )}
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              {teachBackEvaluation.misconception_analysis.classification ===
              'insufficient_evidence'
                ? 'There was not enough evidence to identify a specific misconception.'
                : 'No specific misconception was detected.'}
            </p>
          )}

          <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-4">
            <h3 className="text-sm font-bold text-emerald-900">
              Recommended next activity
            </h3>
            <p className="mt-1 text-sm text-emerald-900">
              {teachBackEvaluation.recommended_next_activity}
            </p>
          </div>

          <p className="text-xs text-slate-500">
            Saved for {teachBackResult.attempt.concept_id} at{' '}
            {new Date(teachBackResult.attempt.timestamp).toLocaleString()}.
          </p>

          {savedConfirmed && (
            <p
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800"
            >
              Session saved to your learning record.
            </p>
          )}

          {persistenceError && (
            <p
              role="alert"
              className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3"
            >
              Save not confirmed: {persistenceError}
            </p>
          )}

          <button
            onClick={() => {
              resetSaveState();
              setTeachBack('');
              setTeachBackInputMode('text');
              setTeachBackResult(null);
              setTeachBackError('');
              setTeachBackVoiceError('');
              setStatus('teach_back_pending');
            }}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold"
          >
            Try Another Explanation
          </button>
        </section>
      )}
    </div>
  );
}