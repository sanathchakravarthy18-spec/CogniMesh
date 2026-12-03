import { NavLink } from 'react-router-dom';

const links = [
  { to: '/', label: 'Student Dashboard' },
  { to: '/faculty', label: 'Faculty Portal' },
  { to: '/syllabus', label: 'Syllabus Upload' },
  { to: '/studio', label: 'Learning Studio' },
  { to: '/assessment', label: 'Assessment' },
  { to: '/voice', label: 'Voice Learning Agent' },
  { to: '/replay', label: 'Cognitive Replay' },
  { to: '/passport', label: 'Skill Passport' },
];

export default function Sidebar() {
  return (
    <aside className="w-60 border-r border-slate-200 bg-slate-50 p-4 flex flex-col gap-1">
      {links.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `px-3 py-2 rounded-md text-sm font-medium ${
              isActive
                ? 'bg-indigo-600 text-white'
                : 'text-slate-700 hover:bg-slate-200'
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </aside>
  );
}