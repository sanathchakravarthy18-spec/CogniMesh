import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  FileUp,
  GitBranch,
  ClipboardCheck,
  Mic,
  History,
  Award,
  Sparkles,
  LogOut,
} from 'lucide-react';

const links = [
  { to: '/', label: 'Student Dashboard', icon: LayoutDashboard },
  { to: '/faculty', label: 'Faculty Portal', icon: Users },
  { to: '/syllabus', label: 'Syllabus Upload', icon: FileUp },
  { to: '/studio', label: 'Learning Studio', icon: GitBranch },
  { to: '/assessment', label: 'Assessment', icon: ClipboardCheck },
  { to: '/voice', label: 'Voice Learning Agent', icon: Mic },
  { to: '/replay', label: 'Cognitive Replay', icon: History },
  { to: '/passport', label: 'Skill Passport', icon: Award },
];

export default function Sidebar() {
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
            <p className="text-[11px] text-slate-400 mt-0.5">Adaptive Learning OS</p>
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
            <Sparkles className="w-3.5 h-3.5" />
            Voice Co-Pilot Ready
          </div>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
            Practice concept teach-back with zero background recording.
          </p>
          <Link
            to="/voice"
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
          >
            <Mic className="w-3.5 h-3.5" /> Launch Session
          </Link>
        </div>

        <Link
          to="/login"
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-white/5 transition"
        >
          <LogOut className="w-4 h-4" /> Switch Role / Sign Out
        </Link>
      </div>
    </aside>
  );
}