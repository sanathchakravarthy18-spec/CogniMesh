import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileUp, CheckCircle2, ArrowRight, Sparkles } from 'lucide-react';
import { uploadSyllabus } from '../services/api';

export default function SyllabusUpload() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const navigate = useNavigate();

  const handleCompile = async (useSample = false) => {
    setLoading(true);
    const data = await uploadSyllabus(useSample ? null : file, { forceSample: useSample });
    setResult(data);
    setLoading(false);
  };

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Syllabus Compiler
        </span>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">
          Compile Syllabus or Deck into Concept Graph
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Extracts modules, concept IDs, prerequisite links, and CO/PO tags.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-2xs">
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-8 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition">
          <FileUp className="w-8 h-8 text-indigo-500 mb-2" />
          <span className="text-sm font-medium text-slate-700">
            {file ? file.name : 'Click to select a PPTX, PPT, PDF, or TXT file'}
          </span>
          <span className="text-xs text-slate-400 mt-1">
            PPTX, PPT, PDF, TXT, MD
          </span>
          <input
            type="file"
            accept=".pptx,.ppt,.pdf,.txt,.md"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </label>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => handleCompile(false)}
            disabled={!file || loading}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? 'Compiling...' : 'Compile Uploaded File'}
          </button>

          <button
            onClick={() => handleCompile(true)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            <Sparkles className="w-4 h-4 text-indigo-600" />
            Load Prepared Demo Syllabus
          </button>
        </div>
      </div>

      {result && (
        <div className="bg-white border border-emerald-200 rounded-xl p-6 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5" />
              Compiled {result.filename} ({result.concepts.length} concepts extracted)
            </div>
            <button
              onClick={() => navigate('/studio')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
            >
              Open Concept Graph <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {result.concepts.map((c) => (
              <div key={c.concept_id} className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-500">{c.concept_id}</span>
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-medium">
                    {c.co_tags?.join(', ')} · {c.po_tags?.join(', ')}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 mt-1">{c.title}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}