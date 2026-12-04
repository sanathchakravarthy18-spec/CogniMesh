import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, BookOpen, BookOpenCheck, Clock, FileUp, Users } from 'lucide-react';
import { getFacultyAnalytics } from '../services/api';

function MetricCard({ label, value, detail, Icon }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between min-h-40">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
        <span>{label}</span>
        <Icon className="w-4 h-4 text-indigo-500" />
      </div>
      <p className="text-3xl font-bold text-slate-900 my-3">{value}</p>
      <span className="text-xs text-slate-500">{detail}</span>
    </div>
  );
}

export default function FacultyDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getFacultyAnalytics()
      .then((data) => {
        if (active) setAnalytics(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load faculty analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Faculty Analytics
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">Learning Outcomes Overview</h1>
          <p className="text-sm text-slate-500">
            Aggregates returned by the CogniMesh learning database.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/faculty/gradebook"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-semibold shadow-sm shadow-indigo-600/25 hover:opacity-95 transition"
          >
            <BookOpenCheck className="w-4 h-4" />
            Manage Class Grades
          </Link>
          <Link
            to="/syllabus"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FileUp className="w-4 h-4" />
            Upload Syllabus PDF
          </Link>
        </div>
      </div>

      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
        Database-wide totals only. Demo and test records may be included; these values are not cohort statistics.
      </p>

      {loading && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500">
          Loading faculty analytics...
        </div>
      )}
      {!loading && error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-sm text-rose-700">
          Unable to load faculty analytics: {error}
        </div>
      )}
      {!loading && !error && analytics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          <MetricCard
            label="Students with completed sessions"
            value={analytics.total_students}
            detail="Unique student IDs in completed sessions"
            Icon={Users}
          />
          <MetricCard
            label="Completed learning sessions"
            value={analytics.total_completed_sessions}
            detail="Persisted sessions marked completed"
            Icon={BookOpen}
          />
          <MetricCard
            label="Learning events"
            value={analytics.total_learning_events}
            detail="Events currently stored in the database"
            Icon={Activity}
          />
          <MetricCard
            label="Average mastery"
            value={`${Number(analytics.average_mastery).toFixed(1)}%`}
            detail="Average across stored student-concept mastery records"
            Icon={Clock}
          />
        </div>
      )}
    </div>
  );
}
