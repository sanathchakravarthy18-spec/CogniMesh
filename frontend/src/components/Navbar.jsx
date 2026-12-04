export default function Navbar({ role }) {
  return (
    <header className="h-14 border-b border-slate-200 bg-white px-6 flex items-center justify-between">
      <div className="font-bold text-lg text-indigo-700">CogniMesh</div>
      <div className="flex items-center gap-3">
        <span className="hidden text-sm text-slate-500 sm:inline">Closed-Loop Adaptive Learning OS</span>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold capitalize text-indigo-700">
          {role} workspace
        </span>
      </div>
    </header>
  );
}