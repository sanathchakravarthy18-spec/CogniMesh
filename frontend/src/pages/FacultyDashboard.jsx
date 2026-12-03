import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  AlertOctagon,
  FileUp,
  Presentation,
  CheckCircle2,
  Award,
  Sparkles,
} from 'lucide-react';

const COHORT_STATS = {
  course: 'CS304 · Data Structures & Algorithms (Sec A)',
  totalStudents: 64,
  avgMastery: 71,
  atRiskCount: 9,
  passportsIssued: 41,
  coAttainment: [
    { code: 'CO1', label: 'Linear Data Structures & Complexity', score: 84 },
    { code: 'CO2', label: 'Trees, Graphs & Balanced Indexing', score: 62 },
    { code: 'CO3', label: 'Hashing & Priority Queues', score: 76 },
    { code: 'CO4', label: 'Algorithmic Problem Decomposition', score: 68 },
  ],
  gapHotspots: [
    {
      concept_id: 'DSA-M2-C04',
      concept: 'AVL Tree Double Rotations (LR / RL)',
      affectedStudents: 23,
      evidenceSource: 'Voice Agent teach-back + Assessment',
      misconception: 'Confusing pivot node order during Left-Right rotation',
    },
    {
      concept_id: 'DSA-M2-C02',
      concept: 'BST Deletion with Two Children',
      affectedStudents: 17,
      evidenceSource: 'Cognitive Replay hesitation spikes',
      misconception: 'Failing to unlink inorder successor from right subtree',
    },
  ],
};

function CircularGauge({ value, color = '#4F46E5', label }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="8" />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute text-center">
        <span className="text-lg font-bold text-slate-900">{value}%</span>
        {label && <p className="text-[10px] text-slate-400 leading-none">{label}</p>}
      </div>
    </div>
  );
}

export default function FacultyDashboard() {
  const [generatedId, setGeneratedId] = useState(null);

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Faculty Analytics & ROI Console
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
            {COHORT_STATS.course}
          </h1>
          <p className="text-sm text-slate-500">
            Live syllabus mapping, corroborated misconception hotspots, and CO/PO attainment
          </p>
        </div>

        <Link
          to="/syllabus"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-semibold shadow-sm shadow-indigo-600/25 hover:opacity-95 transition"
        >
          <FileUp className="w-4 h-4" />
          Upload Syllabus PDF
        </Link>
      </div>

      {/* Top Row: Circular Cohort Gauge + Featured Gradient ROI Card + KPI Tiles */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex items-center gap-4">
          <CircularGauge value={COHORT_STATS.avgMastery} color="#4F46E5" label="Cohort" />
          <div>
            <p className="text-xs font-bold text-slate-900">Cohort Mastery</p>
            <p className="text-[11px] text-emerald-600 font-semibold mt-1">+4.2% post-remediation</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{COHORT_STATS.totalStudents} students</p>
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#3730A3] via-[#4F46E5] to-[#7C3AED] text-white p-5 shadow-md shadow-indigo-600/20 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-indigo-200 font-semibold">
            <span>Placement Readiness</span>
            <Award className="w-4 h-4" />
          </div>
          <div className="my-2">
            <p className="text-3xl font-bold">{COHORT_STATS.passportsIssued}</p>
            <p className="text-xs text-indigo-100/80">QR-Verified Skill Passports issued</p>
          </div>
          <span className="text-[11px] bg-white/15 px-2.5 py-0.5 rounded-full w-fit">
            64% of section verified
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Students Needing Support</span>
            <AlertOctagon className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-3xl font-bold text-slate-900 my-2">{COHORT_STATS.atRiskCount}</p>
          <span className="text-xs text-rose-600 font-medium">Flagged by Learning Twin</span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Active Learners (7d)</span>
            <Users className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-3xl font-bold text-slate-900 my-2">58 / 64</p>
          <span className="text-xs text-emerald-600 font-medium">90.6% weekly engagement</span>
        </div>
      </div>

      {/* Main 12-Col Analytics Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Hotspots (7 cols) */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Cohort Knowledge Gap Hotspots
              </h2>
              <p className="text-xs text-slate-500">
                Corroborated misconceptions across Voice Agent & Assessments
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-semibold">
              <Sparkles className="w-3 h-3" /> AI Remediation Ready
            </span>
          </div>

          <div className="space-y-4">
            {COHORT_STATS.gapHotspots.map((item) => (
              <div
                key={item.concept_id}
                className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/70 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[11px] font-mono rounded-md bg-white border border-slate-200 text-slate-700">
                      {item.concept_id}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">{item.concept}</h3>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700">
                    {item.affectedStudents} students affected
                  </span>
                </div>

                <p className="text-xs text-slate-600">
                  <strong className="text-slate-800">Observed flaw:</strong> {item.misconception}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-slate-400">Source: {item.evidenceSource}</span>
                  <button
                    onClick={() => setGeneratedId(item.concept_id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
                  >
                    {generatedId === item.concept_id ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Remediation Deck Ready
                      </>
                    ) : (
                      <>
                        <Presentation className="w-3.5 h-3.5" /> 1-Click Remediation Slides
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* CO/PO Attainment Split Bars (5 cols) */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">CO / PO Attainment Matrix</h2>
          <p className="text-xs text-slate-500 mb-5">
            Attained vs. remaining gap per Syllabus Compiler tag
          </p>

          <div className="space-y-5">
            {COHORT_STATS.coAttainment.map((co) => (
              <div key={co.code}>
                <div className="flex justify-between text-xs font-medium mb-1.5">
                  <span className="text-slate-800">
                    <span className="font-bold text-indigo-700">{co.code}</span> · {co.label}
                  </span>
                  <span className="font-bold text-slate-900">{co.score}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-rose-400/80 overflow-hidden flex">
                  <div
                    className="h-full bg-emerald-500 rounded-l-full"
                    style={{ width: `${co.score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}