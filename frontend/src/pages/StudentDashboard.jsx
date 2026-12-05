import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  Clock,
  GraduationCap,
  GitBranch,
  Mic,
  SlidersHorizontal,
} from 'lucide-react';
import {
  getKnowledgeGaps,
  getLearningHistory,
  getLearningMastery,
  getReplayEvents,
} from '../services/api';

function CircularGauge({ value, label }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - ((value || 0) / 100) * circumference;

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="8" />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="#4F46E5"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute text-center">
        <span className="text-lg font-bold text-slate-900">
          {value === null ? '—' : `${Math.round(value)}%`}
        </span>
        <p className="text-[10px] text-slate-400 leading-none">{label}</p>
      </div>
    </div>
  );
}

function formatTimestamp(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function StudentDashboard() {
  const [dyslexiaMode, setDyslexiaMode] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const studentId = localStorage.getItem('cognimesh_student_id');

  useEffect(() => {
    let active = true;
    Promise.all([
      getLearningMastery(),
      getLearningHistory(),
      getKnowledgeGaps(),
      getReplayEvents(),
    ])
      .then(([mastery, history, gaps, events]) => {
        if (active) setData({ mastery, history, gaps, events });
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load learning data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const records = data?.mastery.mastery || [];
  const averageMastery = records.length
    ? records.reduce((sum, record) => sum + Number(record.mastery_score), 0) / records.length
    : null;
  const gaps = data?.gaps.knowledge_gaps || [];
  const recentEvents = (data?.events || []).slice(-3);

  return (
    <div
      className={`p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6 ${
        dyslexiaMode ? 'tracking-wider leading-relaxed font-sans' : ''
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Learning Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Demo learner · {studentId || 'No demo student ID set'} · Evidence from saved learning sessions
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setDyslexiaMode(!dyslexiaMode)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
              dyslexiaMode
                ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {dyslexiaMode ? 'Dyslexia Mode: ON' : 'Dyslexia-Friendly'}
          </button>
          <Link
            to="/voice"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-semibold shadow-sm shadow-indigo-600/25 hover:opacity-95 transition"
          >
            <Mic className="w-4 h-4" />
            Start Voice Agent
          </Link>
          <Link
            to="/viva"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-sm hover:bg-slate-800 transition"
          >
            <GraduationCap className="w-4 h-4" />
            AI Viva
          </Link>
        </div>
      </div>

      {loading && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">
          Loading saved learning data...
        </div>
      )}
      {!loading && error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-sm text-rose-700">
          Unable to load the learning dashboard: {error}
        </div>
      )}

      {!loading && !error && data && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex items-center gap-5">
                <CircularGauge value={averageMastery} label="Avg mastery" />
                <div className="space-y-2 flex-1">
                  <h2 className="text-sm font-bold text-slate-900">Learning Evidence</h2>
                  <div className="text-xs text-slate-600 space-y-1">
                    <p>{records.length} concepts with mastery evidence</p>
                    <p>{data.history.total_sessions} completed learning sessions</p>
                  </div>
                </div>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-[#3730A3] via-[#4F46E5] to-[#7C3AED] text-white p-5 shadow-md shadow-indigo-600/20 flex flex-col justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
                  Recorded Outcomes
                </span>
                <div className="my-2">
                  <h2 className="text-lg font-bold">Your persisted learning data</h2>
                  <p className="text-xs text-indigo-100/80 mt-1">
                    {gaps.length} knowledge gaps detected from repeated low evaluation scores
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Link to="/studio" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-indigo-700 text-xs font-bold hover:bg-indigo-50 transition">
                    <GitBranch className="w-3.5 h-3.5" /> Concept Graph
                  </Link>
                  <Link to="/passport" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 text-white text-xs font-medium hover:bg-white/25 transition">
                    <Award className="w-3.5 h-3.5" /> Skill Passport
                  </Link>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Concept Mastery & Knowledge Gaps</h2>
                  <p className="text-xs text-slate-500">Mastery scores and evidence returned by the learning API</p>
                </div>
                <Link to="/studio" className="text-xs font-semibold text-indigo-600 hover:underline">View Graph</Link>
              </div>
              {records.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">No mastery records yet. Complete a learning session to build evidence.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase text-slate-400">
                        <th className="pb-3">Concept</th>
                        <th className="pb-3">Evidence</th>
                        <th className="pb-3">Mastery %</th>
                        <th className="pb-3 w-44">Progress</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {records.map((item) => (
                        <tr key={item.concept_id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3.5 pr-4">
                            <span className="text-xs font-mono text-slate-700">{item.concept_id}</span>
                          </td>
                          <td className="py-3.5 text-xs font-medium text-slate-600">{item.evidence_count}</td>
                          <td className="py-3.5 text-xs font-bold text-slate-900">
                            {Number(item.mastery_score).toFixed(1)}%
                          </td>
                          <td className="py-3.5">
                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full bg-indigo-600 rounded-full"
                                style={{ width: `${item.mastery_score}%` }}
                              />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="xl:col-span-4 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-slate-900">Recent Cognitive Replay</h3>
                <Link to="/replay" className="text-xs font-semibold text-indigo-600 hover:underline">Full Log</Link>
              </div>
              {recentEvents.length === 0 ? (
                <p className="text-sm text-slate-500">No saved learning events yet.</p>
              ) : (
                <div className="space-y-4">
                  {recentEvents.map((event) => (
                    <div key={event.event_id} className="flex gap-3">
                      <span className="w-3 h-3 rounded-full mt-1 bg-indigo-600 shrink-0" />
                      <div className="flex-1 rounded-xl bg-slate-50 border border-slate-100 p-3">
                        <div className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatTimestamp(event.timestamp)}
                        </div>
                        <p className="text-xs font-bold text-slate-900 mt-1">{event.event_type}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{event.concept_id}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Knowledge Gap Status</h3>
                <span className="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                  {gaps.length} {gaps.length === 1 ? 'gap' : 'gaps'}
                </span>
              </div>
              {gaps.length === 0 ? (
                <p className="text-sm text-slate-500">No knowledge gaps detected from repeated low scores.</p>
              ) : (
                gaps.map((gap) => (
                  <div key={gap.concept_id} className="flex items-start gap-3 p-3 rounded-xl bg-rose-50/70 border border-rose-100">
                    <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-slate-900">{gap.concept_id}</p>
                      <p className="text-[11px] text-slate-600">
                        {gap.low_score_count} low scores across {gap.attempts} sessions · average {gap.average_score}%
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
