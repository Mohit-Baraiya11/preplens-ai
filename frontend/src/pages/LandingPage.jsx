import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  FileText,
  Layers,
  Mic,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const FEATURES = [
  {
    icon: Video,
    title: 'Live AI Avatar Interviews',
    desc: 'Practice speaking face-to-face with a Beyond Presence conversational video avatar tailored to your role and level.',
  },
  {
    icon: FileText,
    title: 'Resume-Grounded Questions',
    desc: 'Upload your PDF or DOCX resume (parsed in memory) so every question probes your actual projects, stack, and gaps.',
  },
  {
    icon: Target,
    title: 'Skill-Gap Matrix & Scoring',
    desc: 'Get a calibrated 0–100 score, rubric radar breakdown, exact transcript quotes, and missing skills for your target role.',
  },
  {
    icon: TrendingUp,
    title: 'Progress History & Study Plan',
    desc: 'Every logged-in interview saves to your dashboard so you can track score trends and close missing skills over time.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [config, setConfig] = useState(null);

  useEffect(() => {
    api.getConfigStatus().then(setConfig).catch(() => {});
  }, []);

  return (
    <div className="relative isolate overflow-hidden bg-gradient-to-b from-[#f8faff] via-white to-[#f7f9fd]">
      <div aria-hidden="true" className="ambient-grid pointer-events-none absolute inset-x-0 top-0 h-[760px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-32 h-80 w-80 rounded-full bg-indigo-200/40 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-12 h-96 w-96 rounded-full bg-cyan-100/70 blur-3xl" />
      {/* Hero */}
      <section className="relative mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 lg:px-8 lg:pb-28 lg:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="animate-enter lg:col-span-7">
            <div className="eyebrow mb-6 shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              Your personal interview practice studio
            </div>

            <h1 className="max-w-3xl text-5xl font-bold leading-[1.08] text-slate-950 sm:text-6xl lg:text-[68px]">
              Walk into your next interview{' '}
              <span className="bg-gradient-to-r from-[#3156df] via-[#6260e8] to-[#17a6b8] bg-clip-text text-transparent">
                ready.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">
              Practice for the role you want with an AI interviewer that knows your projects.
              Leave with clear feedback, a focused study plan, and the confidence to try again.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to={user ? '/setup' : '/demo'} className="btn-primary px-6 py-3 text-base">
                {user ? 'Start New Interview' : 'Try Free Demo Interview'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user && (
                <Link to="/auth" className="btn-secondary px-6 py-3 text-base">
                  Sign In to Save Scores
                </Link>
              )}
              {user && (
                <Link to="/dashboard" className="btn-secondary px-6 py-3 text-base">
                  View My Dashboard
                </Link>
              )}
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-blue-600" />
                No login needed for 3-min demo
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-blue-600" />
                In-memory resume parsing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-blue-600" />
                Beginner to Full-Time tracks
              </span>
            </div>
          </div>

          {/* Right Preview Card */}
          <div className="animate-enter-delayed relative lg:col-span-5">
            <div aria-hidden="true" className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-indigo-200/65 via-white to-cyan-200/60 blur-xl" />
            <div className="float-card relative rounded-[2rem] border border-white/90 bg-white/95 p-6 shadow-[0_28px_80px_-32px_rgba(51,74,153,0.4)] backdrop-blur">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-indigo-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Sample report
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold text-slate-900">GenAI / LLM Engineer</h2>
                  <p className="text-xs text-slate-500">Internship Track · Resume + Live Call</p>
                </div>
                <div className="flex h-16 w-16 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-cyan-50 ring-1 ring-indigo-100 shadow-sm">
                  <span className="text-2xl font-extrabold text-blue-700">78</span>
                  <span className="text-[10px] font-semibold uppercase text-blue-500">/100</span>
                </div>
              </div>

              <div className="space-y-3">
                {[
                  { label: 'Technical Depth', val: 82 },
                  { label: 'Problem Solving', val: 76 },
                  { label: 'Communication', val: 84 },
                  { label: 'Role Readiness', val: 71 },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div className="mb-1 flex justify-between text-xs font-medium">
                      <span className="text-slate-600">{bar.label}</span>
                      <span className="text-slate-900">{bar.val}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="progress-fill h-full rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500"
                        style={{ width: `${bar.val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                    Matched Skills
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {['Python', 'RAG', 'FastAPI'].map((s) => (
                      <span
                        key={s}
                        className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                    Missing Skills
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {['LLM Evals', 'Reranking'].map((s) => (
                      <span
                        key={s}
                        className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-blue-600" />
                  Readiness: <strong className="text-slate-800">Interview Ready</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mic className="h-3.5 w-3.5 text-blue-600" />
                  Answer evidence
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="relative border-t border-slate-200/70 bg-white/80 py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              Built like a real hiring loop
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Every interview adapts to whether you are a beginner learning fundamentals, hunting for
              an internship, or applying for full-time engineering roles.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="surface-card interactive-card group p-6 hover:border-indigo-200"
                >
                  <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition duration-300 group-hover:rotate-[-6deg] group-hover:bg-indigo-600 group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works + Live status */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-800 px-6 py-12 text-white shadow-[0_28px_65px_-30px_rgba(32,54,133,0.55)] sm:px-12">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-indigo-400/20 blur-3xl" />
          <div className="relative grid items-center gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <h2 className="text-2xl font-bold sm:text-3xl">
                Ready to see where you stand for your target role?
              </h2>
              <p className="mt-2.5 max-w-xl text-sm text-blue-100 sm:text-base">
                Start with a quick unauthenticated demo interview, or sign in to upload your resume
                and unlock your full skill-gap matrix and progress tracker after every session.
              </p>
              {config && (
                <div className="mt-5 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-white/15 px-3 py-1 font-medium text-white">
                    Avatar: {config.beyond_presence_configured ? 'Beyond Presence Ready' : 'Interactive Practice Ready'}
                  </span>
                  <span className="rounded-full bg-white/15 px-3 py-1 font-medium text-white">
                    LLM: {config.groq_configured ? 'Groq Connected' : 'Groq Not Connected'}
                  </span>
                  <span className="rounded-full bg-white/15 px-3 py-1 font-medium text-white">
                    DB: PostgreSQL (Persistent)
                  </span>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link
                to="/demo"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-indigo-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-50 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Launch Demo
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={user ? '/setup' : '/auth'}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {user ? 'Full Interview' : 'Create Account'}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
