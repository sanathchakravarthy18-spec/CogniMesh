import { Award, ShieldCheck, QrCode, ExternalLink } from 'lucide-react';

const PASSPORT_RECORDS = [
  {
    passport_id: 'CM-PASS-2026-0841',
    skill_name: 'Tree Data Structures & Balanced Indexing',
    co_po: 'CO2 · PO2 · PO3',
    mastery: '88% Verified',
    evidence_summary:
      'Backed by 2 Voice Learning Agent teach-backs, 3 adaptive assessments, and zero unresolved misconceptions.',
    issued_at: 'Dec 2026',
  },
  {
    passport_id: 'CM-PASS-2026-0792',
    skill_name: 'Recursive Problem Decomposition & Stack Analysis',
    co_po: 'CO1 · PO1',
    mastery: '92% Verified',
    evidence_summary:
      'Verified through Concept Graph prerequisite completion and Cognitive Replay audit trail.',
    issued_at: 'Nov 2026',
  },
];

export default function SkillPassport() {
  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Verified Placement & Skill Proof
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            CogniMesh Skill Passport
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Aarav Sharma (4BD22CS014) · Evidence-backed credentials for recruiters and faculty
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
          <ShieldCheck className="w-4 h-4" /> Cryptographically Linked to Replay
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {PASSPORT_RECORDS.map((rec) => (
          <div
            key={rec.passport_id}
            className="bg-white border border-slate-200 rounded-xl p-6 shadow-2xs flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
                  <Award className="w-6 h-6" />
                </div>
                <div className="p-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                  <QrCode className="w-10 h-10" />
                </div>
              </div>

              <div>
                <span className="text-xs font-mono text-slate-500">
                  {rec.passport_id} · {rec.co_po}
                </span>
                <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                  {rec.skill_name}
                </h2>
              </div>

              <p className="text-sm text-slate-600">{rec.evidence_summary}</p>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="font-semibold text-emerald-700">
                {rec.mastery} · Issued {rec.issued_at}
              </span>
              <span className="inline-flex items-center gap-1 text-indigo-600 font-medium">
                QR Verification Active <ExternalLink className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}