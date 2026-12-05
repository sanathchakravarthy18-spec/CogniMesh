import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  FileUp,
  GitBranch,
  ClipboardCheck,
  Mic,
  GraduationCap,
  BookOpenCheck,
  History,
  Award,
  Sparkles,
  LogOut,
} from 'lucide-react';

const STUDENT_LINKS = [
  { to: '/', label: 'My Learning', icon: LayoutDashboard },
  { to: '/studio', label: 'Learning Studio', icon: GitBranch },
  { to: '/assessment', label: 'Assessments', icon: ClipboardCheck },
  { to: '/voice', label: 'Teach-back & Voice Tutor', icon: Mic },
  { to: '/viva', label: 'AI Viva', icon: GraduationCap },
  { to: '/replay', label: 'My Learning History', icon: History },
  { to: '/passport', label: 'Skill Passport', icon: Award },
];

const FACULTY_LINKS = [
  { to: '/faculty', label: 'Faculty Overview', icon: LayoutDashboard },
  { to: '/faculty/gradebook', label: 'Class Gradebook', icon: BookOpenCheck },
  { to: '/syllabus', label: 'Syllabus Compiler', icon: FileUp },
  { to: '/studio', label: 'Concept Graph', icon: GitBranch },
];

export default function Sidebar({ role }) {
  const isFaculty = role === 'faculty';
  const links = isFaculty ? FACULTY_LINKS : STUDENT_LINKS;

  return (
    <aside className="w-64 shrink-0 bg-[#0F172A] text-slate-300 flex flex-col justify-between p-4 min-h-[calc(100vh-3.5rem)]">
      <div className="space-y-6">
        {/* Brand Badge */}
        <div className="flex items-center gap-2.5 px-2 pt-1">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold shadow-md shadow-indigo-500/30">
            C
          </div>
          <div>
            <p className="text-sm font-bold text-white leading-none">CogniMesh</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isFaculty ? 'Faculty Workspace' : 'Student Workspace'}
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/25'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Bottom AI Companion Card (inspired by the video's bottom sidebar card) */}
      <div className="space-y-3 pt-6">
        <div className="rounded-2xl bg-gradient-to-br from-indigo-600/20 to-violet-600/20 border border-indigo-500/30 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
            {isFaculty ? <Users className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
            {isFaculty ? 'Teaching tools' : 'Voice Co-Pilot Ready'}
          </div>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
            {isFaculty
              ? 'Compile a syllabus and inspect its generated concept graph.'
              : 'Practice concept teach-back with zero background recording.'}
          </p>
          <Link
            to={isFaculty ? '/syllabus' : '/voice'}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
          >
            {isFaculty ? <FileUp className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {isFaculty ? 'Open Syllabus Compiler' : 'Launch Teach-back'}
          </Link>
        </div>

        <Link
          to="/login"
          onClick={() => localStorage.removeItem('cognimesh_user_role')}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-white/5 transition"
        >
          <LogOut className="w-4 h-4" /> Switch Workspace / Sign Out
        </Link>
      </div>
    </aside>
  );
}