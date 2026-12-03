import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic,
  GitBranch,
  Sparkles,
  Award,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  SlidersHorizontal,
} from 'lucide-react';

const CONCEPT_SYSTEMS = [
  { id: 'DSA-M1-C01', name: 'Recursion & Call Stack', completed: 95, mastery: 88, status: 'Ready' },
  { id: 'DSA-M2-C01', name: 'BST Insertion & Traversal', completed: 86, mastery: 79, status: 'Ready' },
  { id: 'DSA-M2-C04', name: 'AVL Tree Rotations', completed: 68, mastery: 62, status: 'Needs Work' },
  { id: 'DSA-M2-C02', name: 'BST Deletion (Two-Child)', completed: 54, mastery: 38, status: 'Gap Flagged' },
  { id: 'DSA-M1-C05', name: 'Amortized Complexity', completed: 60, mastery: 49, status: 'Needs Work' },
];

const TODAY_TIMELINE = [
  {
    time: '04:15 PM',
    title: 'Voice Agent Teach-Back',
    sub: 'BST Insertion · Verified',
    tag: 'DSA-M2-C01',
    color: 'bg-indigo-600',
  },
  {
    time: '02:30 PM',
    title: 'Adaptive Assessment',
    sub: 'Recursion Stack · 85%',
    tag: 'DSA-M1-C01',
    color: 'bg-violet-500',
  },
  {
    time: '11:00 AM',
    title: 'Gap X-Ray Triggered',
    sub: 'BST Deletion (2-Child)',
    tag: 'DSA-M2-C02',
    color: 'bg-rose-500',
  },
];

function CircularGauge({ value, color = '#4F46E5', label }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="8"
        />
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
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute text-center">
        <span className="text-lg font-bold text-slate-900">{value}%</span>
        {label && <p className="text-[10px] text-slate-400 leading-none">{label}</p>}
      </div>
    </div>
  );
}

export default function StudentDashboard() {
  const [dyslexiaMode, setDyslexiaMode] = useState(false);

  return (
    <div
      className={`p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6 ${
        dyslexiaMode ? 'tracking-wider leading-relaxed font-sans' : ''
      }`}
    >
      {/* Top Greeting & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome back, Aarav!
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            CS304 · Data Structures & Algorithms — Learning Twin synced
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
        </div>
      </div>

      {/* Main 12-Col Bento Layout (8 left + 4 right rail) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* LEFT 8 COLUMNS */}
        <div className="xl:col-span-8 space-y-6">
          {/* Top Metrics Row: Performance Ring + Featured Gradient Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Performance Gauge Card (from video) */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex items-center gap-5">
              <CircularGauge value={74} color="#4F46E5" label="Mastery" />
              <div className="space-y-2 flex-1">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Learning Twin</h2>
                  <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                    +6% wk
                  </span>
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  <div className="flex justify-between">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-indigo-600" />
                      Avg Concept Score
                    </span>
                    <span className="font-semibold text-slate-900">74%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-400" />
                      Cohort Percentile
                    </span>
                    <span className="font-semibold text-slate-900">88th</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Featured Gradient Focus Card (from Sellora & Smart Edu) */}
            <div className="rounded-2xl bg-gradient-to-br from-[#3730A3] via-[#4F46E5] to-[#7C3AED] text-white p-5 shadow-md shadow-indigo-600/20 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
                  Active Concept · CO2
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/15 text-[11px] font-mono">
                  DSA-M2-C04
                </span>
              </div>
              <div className="my-2">
                <h2 className="text-lg font-bold leading-snug">
                  AVL Tree Rotations & Balance Factors
                </h2>
                <p className="text-xs text-indigo-100/80 mt-0.5">
                  62% mastery evidence · 1 teach-back remaining
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Link
                  to="/studio"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-indigo-700 text-xs font-bold hover:bg-indigo-50 transition"
                >
                  <GitBranch className="w-3.5 h-3.5" /> Concept Graph
                </Link>
                <Link
                  to="/passport"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 text-white text-xs font-medium hover:bg-white/25 transition"
                >
                  <Award className="w-3.5 h-3.5" /> 4 Badges
                </Link>
              </div>
            </div>
          </div>

          {/* AI Forecast Banner (from video's Study Goals panel) */}
          <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/80 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-indigo-950">AI Learning Twin Forecast</p>
                <p className="text-xs text-indigo-800/80">
                  At this pace, you will clear <strong className="text-indigo-700">85% of Module 2 concepts</strong> before Friday's lab—remediate <span className="font-mono font-semibold">DSA-M2-C02</span> next.
                </p>
              </div>
            </div>
            <Link
              to="/studio"
              className="text-xs font-semibold text-indigo-700 hover:underline inline-flex items-center gap-1"
            >
              Remediate Now <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Concept Mastery Table with Green/Red Split Bars (from video's All System List) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Concept Mastery & Knowledge Gap X-Ray
                </h2>
                <p className="text-xs text-slate-500">
                  Verified mastery vs. flagged misconceptions per syllabus concept
                </p>
              </div>
              <Link to="/studio" className="text-xs font-semibold text-indigo-600 hover:underline">
                View Graph
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase text-slate-400">
                    <th className="pb-3">Concept</th>
                    <th className="pb-3">Coverage</th>
                    <th className="pb-3">Mastery %</th>
                    <th className="pb-3 w-44">Mastered vs. Gap Ratio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {CONCEPT_SYSTEMS.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-slate-900 text-xs sm:text-sm">
                          {item.name}
                        </p>
                        <span className="text-[11px] font-mono text-slate-400">{item.id}</span>
                      </td>
                      <td className="py-3.5 text-xs font-medium text-slate-600">
                        {item.completed}%
                      </td>
                      <td className="py-3.5 text-xs font-bold text-slate-900">
                        {item.mastery}%
                      </td>
                      <td className="py-3.5">
                        <div className="h-2 w-full rounded-full bg-rose-400/90 overflow-hidden flex">
                          <div
                            className="h-full bg-emerald-500 rounded-l-full"
                            style={{ width: `${item.mastery}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* RIGHT 4 COLUMNS (Timeline + Readiness Status from video) */}
        <div className="xl:col-span-4 space-y-6">
          {/* Vertical Cognitive Replay Timeline */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900">Today's Cognitive Replay</h3>
              <Link to="/replay" className="text-xs font-semibold text-indigo-600 hover:underline">
                Full Log
              </Link>
            </div>

            <div className="space-y-4">
              {TODAY_TIMELINE.map((ev, i) => (
                <div key={i} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className={`w-3 h-3 rounded-full mt-1 ${ev.color}`} />
                    {i !== TODAY_TIMELINE.length - 1 && (
                      <span className="w-px flex-1 bg-slate-200 my-1" />
                    )}
                  </div>
                  <div className="flex-1 rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {ev.time}
                      </span>
                      <span className="font-mono">{ev.tag}</span>
                    </div>
                    <p className="text-xs font-bold text-slate-900 mt-1">{ev.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{ev.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Readiness Reminder Card (from video's bottom-right Exam Date Reminder) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Readiness & Gap Status</h3>
              <span className="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                2 Gaps
              </span>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-rose-50/70 border border-rose-100">
              <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
              <div>
                <p className="text-xs font-bold text-slate-900">Action Required</p>
                <p className="text-[11px] text-slate-600">
                  BST Deletion (Two-Child) flagged across 2 sessions
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-amber-50/70 border border-amber-100">
              <Clock className="w-5 h-5 text-amber-500 shrink-0" />
              <div>
                <p className="text-xs font-bold text-slate-900">Needs Reinforcement</p>
                <p className="text-[11px] text-slate-600">
                  AVL Double Rotations — complete 1 Voice Teach-Back
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50/70 border border-emerald-100">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="text-xs font-bold text-slate-900">Passport Ready</p>
                <p className="text-[11px] text-slate-600">
                  Recursion & BST Insertion verified for Skill Passport
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}