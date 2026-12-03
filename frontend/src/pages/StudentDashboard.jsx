import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic,
  GitBranch,
  History,
  Award,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Sparkles,
  BookOpen,
} from 'lucide-react';

const MOCK_STUDENT = {
  name: 'Aarav Sharma',
  usn: '4BD22CS014',
  course: 'CS304 · Data Structures & Algorithms',
  overallMastery: 74,
  verifiedSkills: 4,
  streakDays: 6,
  activeConcept: {
    concept_id: 'DSA-M2-C04',
    title: 'AVL Tree Rotations & Balance Factors',
    module: 'Module 2: Balanced Search Trees',
    co_tag: 'CO2',
    po_tag: 'PO2',
    mastery_status: 'in_progress',
    progress: 62,
  },
  knowledgeGaps: [
    {
      concept_id: 'DSA-M2-C02',
      title: 'Binary Search Tree Deletion (Two-Child Case)',
      evidence: 'Corroborated across 2 assessments & 1 Voice Agent teach-back',
      severity: 'high',
    },
    {
      concept_id: 'DSA-M1-C05',
      title: 'Amortized Time Complexity Analysis',
      evidence: 'Recurring hesitation in Cognitive Replay timeline',
      severity: 'medium',
    },
  ],
  recentSessions: [
    {
      id: 'VS-904',
      type: 'Voice Learning Agent',
      concept: 'BST Insertion & Traversal',
      outcome: 'Teach-back verified',
      time: '2 hours ago',
    },
    {
      id: 'AS-412',
      type: 'Adaptive Assessment',
      concept: 'Recursion Stack Frames',
      outcome: '85% · 1 misconception flagged',
      time: 'Yesterday',
    },
  ],
};

export default function StudentDashboard() {
  const [dyslexiaMode, setDyslexiaMode] = useState(false);

  return (
    <div
      className={`p-6 lg:p-8 max-w-7xl mx-auto space-y-6 ${
        dyslexiaMode ? 'tracking-wider leading-relaxed font-sans' : ''
      }`}
    >
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            <BookOpen className="w-3.5 h-3.5" />
            <span>{MOCK_STUDENT.course}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Welcome back, {MOCK_STUDENT.name}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            ID: {MOCK_STUDENT.usn} · Learning Twin synced with latest Cognitive Replay evidence
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setDyslexiaMode(!dyslexiaMode)}
            className={`px-3 py-2 rounded-lg text-xs font-medium border transition ${
              dyslexiaMode
                ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {dyslexiaMode ? 'Dyslexia-Friendly: ON' : 'Dyslexia-Friendly Layout'}
          </button>

          <Link
            to="/voice"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 shadow-xs transition"
          >
            <Mic className="w-4 h-4" />
            Start Voice Agent
          </Link>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase">
            <span>Learning Twin Mastery</span>
            <Sparkles className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">
              {MOCK_STUDENT.overallMastery}%
            </span>
            <span className="text-xs font-medium text-emerald-600">+6% this week</span>
          </div>
          <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full"
              style={{ width: `${MOCK_STUDENT.overallMastery}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase">
            <span>Active Knowledge Gaps</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">
              {MOCK_STUDENT.knowledgeGaps.length}
            </span>
            <span className="text-xs text-slate-500">prerequisites flagged</span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Detected via Knowledge Gap X-Ray
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase">
            <span>Skill Passport Badges</span>
            <Award className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">
              {MOCK_STUDENT.verifiedSkills}
            </span>
            <span className="text-xs text-emerald-600 font-medium">QR-verified</span>
          </div>
          <Link
            to="/passport"
            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
          >
            View Skill Passport <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase">
            <span>Study Consistency</span>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">
              {MOCK_STUDENT.streakDays}d
            </span>
            <span className="text-xs text-slate-500">active streak</span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Last session logged 2 hours ago
          </p>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Active Concept & Knowledge Gap X-Ray */}
        <div className="lg:col-span-2 space-y-6">
          {/* Continue Learning Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Current Focus Concept
              </span>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 text-xs font-mono font-medium rounded bg-slate-100 text-slate-700">
                  {MOCK_STUDENT.activeConcept.concept_id}
                </span>
                <span className="px-2 py-0.5 text-xs font-medium rounded bg-indigo-50 text-indigo-700">
                  {MOCK_STUDENT.activeConcept.co_tag} · {MOCK_STUDENT.activeConcept.po_tag}
                </span>
              </div>
            </div>

            <h2 className="text-xl font-bold text-slate-900 mt-2">
              {MOCK_STUDENT.activeConcept.title}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {MOCK_STUDENT.activeConcept.module}
            </p>

            <div className="mt-4">
              <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5">
                <span>Concept Mastery Evidence</span>
                <span>{MOCK_STUDENT.activeConcept.progress}%</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full"
                  style={{ width: `${MOCK_STUDENT.activeConcept.progress}%` }}
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/studio"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition"
              >
                <GitBranch className="w-4 h-4" />
                Open in Concept Graph
              </Link>
              <Link
                to="/voice"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition"
              >
                <Mic className="w-4 h-4 text-indigo-600" />
                Practice Teach-Back
              </Link>
            </div>
          </div>

          {/* Knowledge Gap X-Ray Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Knowledge Gap X-Ray
                </h3>
                <p className="text-xs text-slate-500">
                  Missing prerequisites backed by repeated learner evidence
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                Action Recommended
              </span>
            </div>

            <div className="space-y-3">
              {MOCK_STUDENT.knowledgeGaps.map((gap) => (
                <div
                  key={gap.concept_id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-slate-200 bg-slate-50/70"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-500">
                        {gap.concept_id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                          gap.severity === 'high'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {gap.severity} priority
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-1">
                      {gap.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">{gap.evidence}</p>
                  </div>

                  <Link
                    to="/studio"
                    className="shrink-0 px-3 py-1.5 rounded-md bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
                  >
                    Remediate
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Recent Cognitive Replay & History */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                Recent Learning Evidence
              </h3>
              <History className="w-4 h-4 text-slate-400" />
            </div>

            <div className="space-y-4">
              {MOCK_STUDENT.recentSessions.map((session) => (
                <div
                  key={session.id}
                  className="p-3.5 rounded-lg border border-slate-200 hover:border-indigo-200 transition"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-medium text-indigo-600">{session.type}</span>
                    <span>{session.time}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    {session.concept}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-emerald-700 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{session.outcome}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Link
            to="/replay"
            className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            Open Full Cognitive Replay
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}