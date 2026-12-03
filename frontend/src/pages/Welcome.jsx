import { Link } from 'react-router-dom';
import {
  GitBranch,
  Mic,
  History,
  Award,
  BarChart3,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';

const CORE_SERVICES = [
  {
    title: 'Syllabus Compiler & Concept Graph',
    desc: 'Upload any syllabus PDF to auto-generate cycle-free prerequisite graphs with CO/PO tags.',
    icon: GitBranch,
    featured: false,
  },
  {
    title: 'Voice Learning Agent',
    desc: 'Conversational concept walkthroughs and teach-back evaluation with explicit mic consent and typed fallback.',
    icon: Mic,
    featured: true,
  },
  {
    title: 'Cognitive Replay & Skill Passport',
    desc: 'Every verified session is logged chronologically and compiled into QR-verified placement credentials.',
    icon: Award,
    featured: false,
  },
  {
    title: 'Learning Twin & Gap X-Ray',
    desc: 'Detects corroborated prerequisite misconceptions across assessments and voice teach-backs.',
    icon: Sparkles,
    featured: false,
  },
  {
    title: 'Faculty ROI & CO/PO Console',
    desc: 'Spot cohort misconception hotspots and generate 1-click remediation slides in seconds.',
    icon: BarChart3,
    featured: false,
  },
  {
    title: 'Traceable Learning Evidence',
    desc: 'Zero background recording, zero raw audio storage by default, and full transcript review.',
    icon: ShieldCheck,
    featured: false,
  },
];

export default function Welcome() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="bg-[#0B102E] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center font-bold">
              C
            </div>
            <span className="font-bold text-lg tracking-tight">CogniMesh</span>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm text-indigo-100/80">
            <a href="#services" className="hover:text-white transition">Platform</a>
            <a href="#loop" className="hover:text-white transition">How It Works</a>
            <Link to="/studio" className="hover:text-white transition">Concept Graph</Link>
            <Link to="/faculty" className="hover:text-white transition">Faculty ROI</Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-white/10 hover:bg-white/20 transition"
            >
              Log In
            </Link>
            <Link
              to="/"
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/30 transition"
            >
              Launch App
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section (Smart Edu Navy-to-Indigo Gradient) */}
      <section className="bg-gradient-to-b from-[#0B102E] via-[#26258F] to-[#5B58F6] text-white pt-16 pb-24 px-6 relative overflow-hidden">
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-indigo-100">
            <Sparkles className="w-3.5 h-3.5" /> Closed-Loop Adaptive Learning OS · Team Lo-Ki Winners
          </span>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
            Learn <span className="italic font-serif font-normal text-indigo-200">Smarter</span>.
            <br />
            Master every concept with your{' '}
            <span className="italic font-serif font-normal text-indigo-200">AI Twin</span>.
          </h1>

          <p className="text-sm sm:text-base text-indigo-100/85 max-w-2xl mx-auto leading-relaxed">
            CogniMesh compiles any university syllabus PDF into an interactive Concept Graph, pairs students with a conversational Voice Learning Agent, and turns verified teach-backs into QR-backed Skill Passports.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-indigo-700 text-sm font-bold shadow-lg hover:bg-indigo-50 transition"
            >
              Open Student Dashboard <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold border border-white/20 transition"
            >
              Split-Screen Role Login
            </Link>
          </div>

          {/* Mini Stat Pill Strip */}
          <div className="pt-8 grid grid-cols-3 max-w-lg mx-auto gap-4 text-center">
            <div className="rounded-2xl bg-white/10 border border-white/15 py-3 px-2">
              <p className="text-xl font-bold">CO / PO</p>
              <p className="text-[11px] text-indigo-100/80">Auto-Tagged</p>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 py-3 px-2">
              <p className="text-xl font-bold">Zero</p>
              <p className="text-[11px] text-indigo-100/80">Background Audio</p>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 py-3 px-2">
              <p className="text-xl font-bold">100%</p>
              <p className="text-[11px] text-indigo-100/80">Traceable Replay</p>
            </div>
          </div>
        </div>
      </section>

      {/* Core Services Grid (with Featured Gradient Card from Smart Edu) */}
      <section id="services" className="max-w-7xl mx-auto px-6 py-20 space-y-12">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            What We Offer
          </span>
          <h2 className="text-3xl font-bold text-slate-900 mt-2">
            Our Core Learning Engine
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            Built to close the loop between syllabus structure, active recall, and placement-ready proof.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {CORE_SERVICES.map(({ title, desc, icon: Icon, featured }) => (
            <div
              key={title}
              className={`rounded-2xl p-6 transition ${
                featured
                  ? 'bg-gradient-to-br from-[#3730A3] via-[#4F46E5] to-[#7C3AED] text-white shadow-xl shadow-indigo-600/25'
                  : 'bg-slate-50/80 border border-slate-200/80 hover:border-indigo-300 hover:bg-white'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${
                  featured ? 'bg-white/15 text-white' : 'bg-indigo-600 text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <h3 className={`text-base font-bold ${featured ? 'text-white' : 'text-slate-900'}`}>
                {title}
              </h3>
              <p
                className={`text-xs mt-2 leading-relaxed ${
                  featured ? 'text-indigo-100/90' : 'text-slate-600'
                }`}
              >
                {desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section id="loop" className="max-w-7xl mx-auto px-6 pb-20">
        <div className="rounded-3xl bg-gradient-to-r from-[#0F172A] via-[#312E81] to-[#4F46E5] text-white p-10 sm:p-14 text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-bold">
            Ready to experience the closed-loop demo?
          </h2>
          <p className="text-sm text-indigo-100/80 max-w-xl mx-auto">
            Upload a syllabus, explore the ReactFlow Concept Graph, run a Voice Agent teach-back, and verify it live in Cognitive Replay.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/syllabus"
              className="px-6 py-3 rounded-xl bg-white text-indigo-700 text-sm font-bold hover:bg-indigo-50 transition"
            >
              Start with Syllabus Upload
            </Link>
            <Link
              to="/voice"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold transition"
            >
              <CheckCircle2 className="w-4 h-4" /> Try Voice Learning Agent
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}