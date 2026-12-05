import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Mic, Sparkles, CheckCircle2 } from 'lucide-react';

const DEMO_STUDENT_ID = 'STUDENT_TEST';

export default function Login() {
  const [showPass, setShowPass] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleChoice, setRoleChoice] = useState('student');
  const navigate = useNavigate();

  const enterWorkspace = (role) => {
    localStorage.setItem('cognimesh_user_role', role);
    if (role === 'student') {
      localStorage.setItem('cognimesh_student_id', DEMO_STUDENT_ID);
      navigate('/');
    } else {
      navigate('/faculty');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    enterWorkspace(roleChoice);
  };

  return (
    <div className="min-h-screen bg-white grid grid-cols-1 lg:grid-cols-2 p-4 lg:p-6 gap-6">
      {/* Left: Clean Form */}
      <div className="flex flex-col justify-between px-6 sm:px-14 py-6 max-w-xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white font-bold">
            C
          </div>
          <span className="font-bold text-lg text-slate-900">CogniMesh</span>
        </div>

        <div className="my-auto py-10">
          <h1 className="text-3xl font-bold text-slate-900">Welcome Back</h1>
          <p className="text-sm text-slate-500 mt-1.5">
            Sign in to access your Concept Graph, Voice Learning Agent, and Skill Passport.
          </p>
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3 mt-4">
            Demo only: this screen does not authenticate accounts. Learning data uses a temporary local demo student ID.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <div>
              <label htmlFor="workspace-role" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Open workspace
              </label>
              <select
                id="workspace-role"
                value={roleChoice}
                onChange={(e) => setRoleChoice(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="student">Student workspace</option>
                <option value="faculty">Faculty workspace</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                University Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Not used for demo authentication"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Not used for demo authentication"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm pr-11 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#4338CA] hover:bg-[#3730A3] text-white font-semibold text-sm shadow-md shadow-indigo-600/20 transition"
            >
              Continue in Demo Mode
            </button>
          </form>

          <div className="mt-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-400">Quick Demo Switch</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => enterWorkspace('student')}
              className="py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Student Workspace
            </button>
            <button
              type="button"
              onClick={() => enterWorkspace('faculty')}
              className="py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Faculty Workspace
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>CogniMesh · Team Lo-Ki Winners</span>
          <span>Closed-Loop Adaptive OS</span>
        </div>
      </div>

      {/* Right: Vibrant Royal-Indigo Showcase Panel (Sellora style) */}
      <div className="hidden lg:flex flex-col justify-between rounded-3xl bg-gradient-to-br from-[#3B38F2] via-[#4338CA] to-[#312E81] p-10 text-white relative overflow-hidden">
        <div className="max-w-md space-y-3 z-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" /> Evidence-Backed Learning
          </span>
          <h2 className="text-3xl font-bold leading-tight">
            Master every concept with your AI Learning Twin.
          </h2>
          <p className="text-sm text-indigo-100/80">
            Turn any syllabus PDF into an interactive Concept Graph, conversational Voice Agent, and verified Skill Passport.
          </p>
        </div>

        {/* Floating Dashboard Preview Card */}
        <div className="bg-white text-slate-900 rounded-2xl p-5 shadow-2xl space-y-4 z-10 mt-8">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 p-4 text-white">
              <p className="text-[11px] text-indigo-100">Learning Twin Mastery</p>
              <p className="text-2xl font-bold mt-1">74%</p>
              <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full inline-block mt-1">
                +6% this week
              </span>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700">
                <Mic className="w-3.5 h-3.5" /> Voice Agent
              </div>
              <p className="text-xs text-slate-600 mt-1.5">
                AVL Rotations teach-back verified in 01:42
              </p>
              <div className="flex items-center gap-1 text-[11px] text-emerald-600 font-semibold mt-2">
                <CheckCircle2 className="w-3.5 h-3.5" /> Saved to Replay
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex justify-between text-xs font-semibold">
              <span>CO2 · Trees & Balanced Indexing</span>
              <span className="text-indigo-600">82%</span>
            </div>
            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full w-[82%] bg-indigo-600 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}