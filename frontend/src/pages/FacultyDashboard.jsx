import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  BarChart3,
  AlertOctagon,
  FileUp,
  Presentation,
  CheckCircle2,
  Award,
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

export default function FacultyDashboard() {
  const [generatedId, setGeneratedId] = useState(null);

  const handleGenerateSlides = (conceptId) => {
    setGeneratedId(conceptId);
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Faculty Analytics & ROI Console
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            {COHORT_STATS.course}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live syllabus mapping, corroborated misconception hotspots, and CO/PO attainment
          </p>
        </div>

        <Link
          to="/syllabus"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 shadow-xs transition"
        >
          <FileUp className="w-4 h-4" />
          Upload Syllabus PDF
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase text-slate-500">
            <span>Enrolled Cohort</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-3">
            {COHORT_STATS.totalStudents}
          </p>
          <p className="text-xs text-slate-500 mt-2">58 active in last 7 days</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase text-slate-500">
            <span>Cohort Avg Mastery</span>
            <BarChart3 className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-3">
            {COHORT_STATS.avgMastery}%
          </p>
          <p className="text-xs text-emerald-600 font-medium mt-2">
            +4.2% since last remediation
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase text-slate-500">
            <span>Students Needing Support</span>
            <AlertOctagon className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-3">
            {COHORT_STATS.atRiskCount}
          </p>
          <p className="text-xs text-rose-600 font-medium mt-2">
            Flagged by Learning Twin
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase text-slate-500">
            <span>Verified Skill Passports</span>
            <Award className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-3">
            {COHORT_STATS.passportsIssued}
          </p>
          <p className="text-xs text-slate-500 mt-2">Placement-ready evidence</p>
        </div>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Misconception Hotspots & One-Click Remediation (3 cols) */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Cohort Knowledge Gap Hotspots
              </h2>
              <p className="text-xs text-slate-500">
                Concepts with repeated, corroborated misconceptions across learners
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {COHORT_STATS.gapHotspots.map((item) => (
              <div
                key={item.concept_id}
                className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-xs font-mono rounded bg-white border border-slate-200 text-slate-700">
                      {item.concept_id}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">
                      {item.concept}
                    </h3>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700">
                    {item.affectedStudents} students affected
                  </span>
                </div>

                <p className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Observed flaw:</span>{' '}
                  {item.misconception}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-slate-500">
                    Source: {item.evidenceSource}
                  </span>

                  <button
                    onClick={() => handleGenerateSlides(item.concept_id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition"
                  >
                    {generatedId === item.concept_id ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Remediation Deck Ready
                      </>
                    ) : (
                      <>
                        <Presentation className="w-3.5 h-3.5" />
                        1-Click Remediation Slides
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* CO/PO Attainment Matrix (2 cols) */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">
            CO / PO Attainment Tracker
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Auto-mapped from Syllabus Compiler concept tags
          </p>

          <div className="space-y-4">
            {COHORT_STATS.coAttainment.map((co) => (
              <div key={co.code}>
                <div className="flex justify-between text-xs font-medium mb-1">
                  <span className="text-slate-800">
                    <span className="font-bold text-indigo-700">{co.code}</span> ·{' '}
                    {co.label}
                  </span>
                  <span className="font-semibold text-slate-900">{co.score}%</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      co.score >= 75
                        ? 'bg-emerald-500'
                        : co.score >= 65
                        ? 'bg-indigo-600'
                        : 'bg-amber-500'
                    }`}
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