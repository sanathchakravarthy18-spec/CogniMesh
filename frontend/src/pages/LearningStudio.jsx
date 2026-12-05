import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Mic, HelpCircle, FileUp } from 'lucide-react';
import ConceptGraph from '../components/ConceptGraph';
import { getConcepts, getTutorExplanation } from '../services/api';

export default function LearningStudio() {
  const isFaculty = localStorage.getItem('cognimesh_user_role') === 'faculty';
  const [concepts, setConcepts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [tutor, setTutor] = useState(null);

  useEffect(() => {
    getConcepts().then((list) => {
      setConcepts(list);
      if (list.length) {
        const initial = list[list.length - 1];
        setSelected(initial);
        getTutorExplanation(initial).then(setTutor).catch(() => setTutor(null));
      }
    });
  }, []);

  const handleConceptSelect = (id) => {
    const next = concepts.find((concept) => concept.concept_id === id);
    if (!next) return;
    setSelected(next);
    setTutor(null);
    getTutorExplanation(next).then(setTutor).catch(() => setTutor(null));
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Learning Studio & Concept Graph
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Interactive Prerequisite Graph & Socratic Co-Pilot
          </h1>
        </div>
        <Link
          to={isFaculty ? '/syllabus' : '/voice'}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
        >
          {isFaculty ? <FileUp className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {isFaculty ? 'Manage Syllabus' : 'Open Voice Learning Agent'}
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 space-y-2">
          <p className="text-xs text-slate-500">
            Click any node to inspect prerequisites, CO/PO tags, and AI Tutor explanation.
          </p>
          <ConceptGraph
            concepts={concepts}
            selectedId={selected?.concept_id}
            onSelect={handleConceptSelect}
          />
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-2xs">
          {selected ? (
            <>
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 text-xs font-mono rounded bg-slate-100 text-slate-700">
                  {selected.concept_id}
                </span>
                <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                  {selected.co_tags?.join(', ')} · {selected.po_tags?.join(', ')}
                </span>
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900">{selected.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Prerequisites:{' '}
                  {selected.prerequisite_ids?.length
                    ? selected.prerequisite_ids.join(', ')
                    : 'None (Foundational)'}
                </p>
              </div>

              {!tutor ? (
                <p className="text-sm text-slate-500">Generating concept-grounded explanation...</p>
              ) : (
                tutor && (
                  <div className="space-y-3 text-sm">
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 mb-1">
                        <Sparkles className="w-3.5 h-3.5" /> AI Tutor Explanation
                      </div>
                      <p className="text-slate-700">{tutor.explanation}</p>
                    </div>

                    <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200">
                      <div className="text-xs font-semibold text-emerald-800 mb-1">
                        Example & Analogy
                      </div>
                      <p className="text-slate-700">{tutor.example}</p>
                    </div>

                    <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 mb-1">
                        <HelpCircle className="w-3.5 h-3.5" /> Socratic Co-Pilot Check
                      </div>
                      <p className="text-slate-800">{tutor.socratic_question}</p>
                    </div>
                  </div>
                )
              )}
            </>
          ) : (
            <p className="text-sm text-slate-500">Select a concept node to begin.</p>
          )}
        </div>
      </div>
    </div>
  );
}