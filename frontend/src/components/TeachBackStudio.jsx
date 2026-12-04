import { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Lightbulb,
  LoaderCircle,
  Mic,
  Search,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { evaluateTeachBack } from '../services/api';

const PREFERENCES = [
  { value: 'mixed', label: 'A mix of formats' },
  { value: 'visual', label: 'Visual diagrams' },
  { value: 'auditory', label: 'Speaking and listening' },
  { value: 'reading', label: 'Reading and flashcards' },
  { value: 'interactive', label: 'Hands-on practice' },
];

const FORMAT_LABELS = {
  flowchart: 'Flowchart',
  concept_graph: 'Concept graph',
  flashcards: 'Flashcards',
  interactive_teaching: 'Interactive teaching',
  say_it_aloud: 'Say it aloud',
};

const TABS = [
  { id: 'flowchart', label: 'Flowchart', icon: GitBranch },
  { id: 'concept_graph', label: 'Concept graph', icon: Sparkles },
  { id: 'flashcards', label: 'Flashcards', icon: BookOpen },
  { id: 'interactive_teaching', label: 'Teach it again', icon: Lightbulb },
  { id: 'say_it_aloud', label: 'Say it aloud', icon: Mic },
];

function speechLanguage(language) {
  return language || 'en-IN';
}

function youtubeSearchUrl(topic, focus = '') {
  const query = [topic, focus, 'explained lesson'].filter(Boolean).join(' ');
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

export default function TeachBackStudio({ concept, language }) {
  const [answer, setAnswer] = useState('');
  const [inputMode, setInputMode] = useState('typed');
  const [learningPreference, setLearningPreference] = useState('mixed');
  const [result, setResult] = useState(null);
  const [retryAnswer, setRetryAnswer] = useState('');
  const [activeTab, setActiveTab] = useState('flowchart');
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const recognitionRef = useRef(null);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
  }, []);

  const stopRecording = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setRecording(false);
  };

  const startRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Speech recognition is not available in this browser. You can type your explanation instead.');
      return;
    }

    setError('');
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = speechLanguage(language);
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((item) => item[0].transcript)
          .join(' ')
          .trim();
        setAnswer(transcript);
      };
      recognition.onerror = (event) => {
        setError(`Microphone error: ${event.error}. You can continue by typing.`);
        setRecording(false);
      };
      recognition.onend = () => setRecording(false);
      recognitionRef.current = recognition;
      setInputMode('voice_transcript');
      setRecording(true);
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setRecording(false);
      setError('Could not start speech recognition. You can type your explanation instead.');
    }
  };

  const submitExplanation = async (value = answer, mode = inputMode) => {
    if (!concept?.concept_id) {
      setError('Choose a topic from a processed syllabus before starting a teach-back.');
      return;
    }
    if (!value.trim()) {
      setError('Explain the concept in your own words before submitting.');
      return;
    }

    stopRecording();
    setLoading(true);
    setError('');
    try {
      const response = await evaluateTeachBack({
        conceptId: concept.concept_id,
        concept: concept.title,
        referenceExplanation: concept.description || '',
        studentAnswer: value.trim(),
        language: language === 'kn-IN' ? 'Kannada' : language === 'hi-IN' ? 'Hindi' : 'English',
        learningPreference,
        inputMode: mode,
      });
      setResult(response);
      setRetryAnswer('');
      setFlashcardIndex(0);
      setFlashcardFlipped(false);
      const suggestedFormat = response.study_resources?.recommended_formats?.[0];
      if (TABS.some((tab) => tab.id === suggestedFormat)) setActiveTab(suggestedFormat);
    } catch (requestError) {
      setError(requestError.message || 'Teach-back evaluation failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const readAloud = () => {
    const text = result?.study_resources?.say_it_aloud_prompt;
    if (!text || !window.speechSynthesis) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLanguage(language);
    utterance.rate = 0.9;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    utterance.onstart = () => setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const evaluation = result?.evaluation;
  const resources = result?.study_resources || evaluation?.study_resources;
  const revisionTopics = [
    ...(evaluation?.missing_concepts || []),
    ...(evaluation?.incorrect_understanding || []),
  ];
  const flashcards = resources?.flashcards || [];
  const activeFlashcard = flashcards[flashcardIndex];

  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-white to-indigo-50/70 p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" /> Feynman teach-back
            </span>
            <h2 className="mt-2 text-lg font-bold text-slate-900">
              Teach {concept?.title || 'a concept'} in your own words
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              Explain it simply as if teaching a beginner. The AI checks your understanding against the taught syllabus—not your speaking confidence or answer length.
            </p>
          </div>
          <label className="min-w-52 text-xs font-semibold text-slate-600">
            Preferred learning format
            <select
              value={learningPreference}
              onChange={(event) => setLearningPreference(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800"
            >
              {PREFERENCES.map((preference) => (
                <option key={preference.value} value={preference.value}>{preference.label}</option>
              ))}
            </select>
            <span className="mt-1 block font-normal text-slate-500">
              A flexible preference—you can switch formats any time.
            </span>
          </label>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          {[
            ['1', 'Explain simply'],
            ['2', 'Spot gaps or confusion'],
            ['3', 'Rebuild your understanding'],
          ].map(([number, label]) => (
            <div key={number} className="flex items-center gap-2 rounded-xl border border-white bg-white/80 px-3 py-2.5 text-xs font-medium text-slate-700">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">{number}</span>
              {label}
            </div>
          ))}
        </div>

        <label htmlFor="teach-back-answer" className="mt-5 block text-sm font-semibold text-slate-800">
          Your explanation
        </label>
        <textarea
          id="teach-back-answer"
          rows={5}
          maxLength={8000}
          value={answer}
          onChange={(event) => {
            setAnswer(event.target.value);
            setInputMode('typed');
          }}
          placeholder={`How would you teach ${concept?.title || 'this concept'} to someone new to it?`}
          className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white p-3.5 text-sm leading-relaxed text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={recording ? stopRecording : startRecording}
              disabled={loading}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${recording ? 'bg-rose-600 text-white' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
            >
              <Mic className="h-4 w-4" />
              {recording ? 'Stop recording' : 'Explain by voice'}
            </button>
            <span className="self-center text-xs text-slate-500">Microphone is used only after you start recording; only the transcript is submitted.</span>
          </div>
          <button
            type="button"
            onClick={() => submitExplanation()}
            disabled={loading || recording || !answer.trim() || !concept?.concept_id}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {loading ? 'Checking your understanding…' : 'Evaluate my explanation'}
          </button>
        </div>
        {recording && (
          <p role="status" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            Listening. Speak naturally, then stop recording to review the transcript.
          </p>
        )}
        {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      </div>

      {evaluation && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
            <div className="flex min-w-36 items-center justify-center gap-3 rounded-2xl bg-slate-900 p-5 text-white">
              <Award className="h-7 w-7 text-amber-300" />
              <div>
                <div className="text-3xl font-bold">{evaluation.grade}</div>
                <div className="text-xs text-slate-300">{evaluation.score}/100</div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {evaluation.understanding_level.replaceAll('_', ' ')}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{evaluation.personalized_feedback}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-600">
                <span className="rounded-full bg-slate-100 px-2.5 py-1">Accuracy {evaluation.conceptual_accuracy}%</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1">Completeness {evaluation.completeness}%</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1">Clarity {evaluation.clarity}%</span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <h3 className="text-sm font-bold text-emerald-900">What you understood</h3>
              {evaluation.what_was_explained_correctly.length ? (
                <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-emerald-900">
                  {evaluation.what_was_explained_correctly.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}
                </ul>
              ) : <p className="mt-2 text-sm text-emerald-900">Keep explaining; this attempt did not provide enough evidence yet.</p>}
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <h3 className="text-sm font-bold text-amber-900">What to strengthen</h3>
              {revisionTopics.length ? (
                <ul className="mt-2 space-y-2 text-sm text-amber-900">
                  {revisionTopics.map((item, index) => (
                    <li key={`${item}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/70 px-2.5 py-2">
                      <span>{item}</span>
                      <a
                        href={youtubeSearchUrl(concept?.title || 'this topic', item)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-rose-700 underline underline-offset-2"
                      >
                        <Search className="h-3.5 w-3.5" /> Find videos
                      </a>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-sm text-amber-900">No specific gaps were identified from this explanation.</p>}
              {evaluation.misconception_analysis?.misconception_detected && (
                <p className="mt-3 rounded-lg bg-white/80 p-2.5 text-xs text-amber-950">
                  Possible misconception: {evaluation.misconception_analysis.misconception}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Still have questions about {concept?.title || 'this topic'}?</h3>
              <p className="mt-1 text-xs text-slate-600">
                Search YouTube for lessons on this taught topic. Review the video and channel before relying on it.
              </p>
            </div>
            <a
              href={youtubeSearchUrl(concept?.title || 'this topic')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-700"
            >
              <Search className="h-4 w-4" /> Find topic videos
            </a>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Choose how to learn next</h3>
                <p className="mt-1 text-xs text-slate-500">All formats stay available. Recommended for you: {resources.recommended_formats.map((item) => FORMAT_LABELS[item] || item).join(', ')}.</p>
              </div>
            </div>
            <div role="tablist" aria-label="Learning formats" className="mt-4 flex flex-wrap gap-2">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${activeTab === id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  <Icon className="h-3.5 w-3.5" />{label}
                </button>
              ))}
            </div>

            {activeTab === 'flowchart' && (
              <ol className="mt-4 grid gap-3 sm:grid-cols-2">
                {resources.flowchart.map((step, index) => (
                  <li key={`${step.step}-${index}`} className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">{index + 1}</span>
                    <div><h4 className="text-xs font-bold text-slate-800">{step.step}</h4><p className="mt-1 text-sm text-slate-600">{step.detail}</p></div>
                  </li>
                ))}
              </ol>
            )}

            {activeTab === 'concept_graph' && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {resources.concept_graph.nodes.map((node, index) => (
                  <div key={node.id} className="flex items-center gap-2">
                    {index > 0 && <span aria-hidden="true" className="text-slate-400">→</span>}
                    <div className={`max-w-56 rounded-xl border px-3 py-2.5 text-xs font-medium ${node.kind === 'gap' ? 'border-amber-200 bg-amber-50 text-amber-900' : node.kind === 'strength' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-indigo-200 bg-indigo-50 font-bold text-indigo-900'}`}>
                      {node.label}
                    </div>
                  </div>
                ))}
                {!resources.concept_graph.nodes.length && <p className="text-sm text-slate-500">Explain more to build your concept map.</p>}
              </div>
            )}

            {activeTab === 'flashcards' && activeFlashcard && (
              <div className="mx-auto mt-4 max-w-xl">
                <button
                  type="button"
                  aria-pressed={flashcardFlipped}
                  onClick={() => setFlashcardFlipped((flipped) => !flipped)}
                  className="min-h-36 w-full rounded-2xl border border-indigo-200 bg-indigo-50 p-6 text-center transition hover:bg-indigo-100"
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">{flashcardFlipped ? 'Answer' : 'Prompt'} · click to flip</span>
                  <span className="mt-3 block text-base font-semibold leading-relaxed text-slate-800">{flashcardFlipped ? activeFlashcard.back : activeFlashcard.front}</span>
                </button>
                <div className="mt-3 flex items-center justify-between">
                  <button type="button" aria-label="Previous flashcard" onClick={() => { setFlashcardIndex((index) => (index - 1 + flashcards.length) % flashcards.length); setFlashcardFlipped(false); }} className="rounded-lg border border-slate-200 p-2 text-slate-600"><ChevronLeft className="h-4 w-4" /></button>
                  <span className="text-xs text-slate-500">{flashcardIndex + 1} of {flashcards.length}</span>
                  <button type="button" aria-label="Next flashcard" onClick={() => { setFlashcardIndex((index) => (index + 1) % flashcards.length); setFlashcardFlipped(false); }} className="rounded-lg border border-slate-200 p-2 text-slate-600"><ChevronRight className="h-4 w-4" /></button>
                </div>
              </div>
            )}

            {activeTab === 'interactive_teaching' && (
              <div className="mt-4 rounded-xl bg-violet-50 p-4">
                <h4 className="text-sm font-bold text-violet-950">Your next teach-back prompt</h4>
                <p className="mt-2 text-sm text-violet-900">{resources.interactive_prompt}</p>
                <textarea
                  rows={3}
                  value={retryAnswer}
                  onChange={(event) => setRetryAnswer(event.target.value)}
                  placeholder="Try explaining it again with this new prompt…"
                  className="mt-3 w-full rounded-xl border border-violet-200 bg-white p-3 text-sm outline-none focus:ring-2 focus:ring-violet-200"
                />
                <button type="button" onClick={() => { setAnswer(retryAnswer); submitExplanation(retryAnswer, 'typed'); }} disabled={!retryAnswer.trim() || loading} className="mt-2 inline-flex items-center gap-2 rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                  <Send className="h-3.5 w-3.5" /> Teach it back again
                </button>
              </div>
            )}

            {activeTab === 'say_it_aloud' && (
              <div className="mt-4 rounded-xl bg-sky-50 p-4">
                <h4 className="text-sm font-bold text-sky-950">One-minute explanation challenge</h4>
                <p className="mt-2 text-sm text-sky-900">{resources.say_it_aloud_prompt}</p>
                <button type="button" onClick={readAloud} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-sky-200 bg-white px-3 py-2 text-xs font-semibold text-sky-800">
                  {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  {speaking ? 'Stop reading' : 'Read prompt aloud'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
