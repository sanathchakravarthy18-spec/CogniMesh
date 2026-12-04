import { useEffect, useState } from 'react';
import { Award, ShieldCheck } from 'lucide-react';
import { getSkillPassport } from '../services/api';

export default function SkillPassport() {
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getSkillPassport()
      .then((data) => {
        if (!Array.isArray(data.skills)) {
          throw new Error('The Skill Passport API returned an invalid skills list.');
        }
        if (active) setSkills(data.skills);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load verified skills.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Evidence-Backed Skills
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">CogniMesh Skill Passport</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Skills shown here meet the backend mastery and evidence thresholds.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
          <ShieldCheck className="w-4 h-4" /> Backend-verified mastery evidence
        </span>
      </div>

      {loading && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          Loading verified skills...
        </div>
      )}
      {!loading && error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-sm text-rose-700">
          Unable to load the Skill Passport: {error}
        </div>
      )}
      {!loading && !error && skills.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No verified skills yet. A concept appears here after it meets the backend mastery and evidence requirements.
        </div>
      )}
      {!loading && !error && skills.length > 0 && (
        <div className="grid md:grid-cols-2 gap-6">
          {skills.map((skill) => (
            <div
              key={skill.concept_id}
              className="bg-white border border-slate-200 rounded-xl p-6 shadow-2xs flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
                    <Award className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                    {skill.verification_status}
                  </span>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{skill.skill_name || skill.concept_id}</h2>
                </div>
              </div>
              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-700">
                  Mastery: {Number(skill.mastery_score).toFixed(1)}%
                </span>
                <span className="text-slate-600">{skill.evidence_count} evidence records</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
