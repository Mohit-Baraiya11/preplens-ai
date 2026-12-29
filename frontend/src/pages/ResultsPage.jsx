import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  LayoutDashboard,
  Loader2,
  Lock,
  MessageSquareQuote,
  PlayCircle,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts';
import ScoreRing from '../components/ScoreRing';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const PRIORITY_STYLE = {
  High: 'bg-red-50 text-red-700 ring-red-200',
  Medium: 'bg-amber-50 text-amber-700 ring-amber-200',
  Low: 'bg-slate-100 text-slate-700 ring-slate-200',
};

export default function ResultsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    api
      .getInterview(id)
      .then(setSession)
      .catch((err) => setError(err.message || 'Could not load interview report.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          Loading your evaluation report...
        </div>
      </div>
    );
  }

  if (!session || !session.report) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">Report not ready</h1>
        <p className="mt-2 text-sm text-slate-600">
          {error || 'Finish the interview first to generate your score and skill-gap report.'}
        </p>
        <Link to={`/interview/${id}`} className="btn-primary mt-6">
          Return to Interview
        </Link>
      </div>
    );
  }

  const report = session.report;
  const dimEntries = Object.values(report.dimensions || {});
  const radarData = dimEntries.map((d) => ({
    subject: d.label || 'Skill',
    score: d.score || 0,
    fullMark: 100,
  }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <div className="surface-card animate-enter overflow-hidden">
        <div className="grid items-center gap-6 bg-gradient-to-br from-white via-indigo-50/30 to-cyan-50/70 p-6 sm:p-8 lg:grid-cols-12">
          <div className="flex flex-col items-center sm:flex-row sm:items-center sm:gap-6 lg:col-span-8">
            <ScoreRing score={report.overall_score} size={136} label="Overall" />
            <div className="mt-4 text-center sm:mt-0 sm:text-left">
              <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white">
                  {report.readiness_level}
                </span>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100">
                  {session.role_title}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                  {session.experience_label}
                </span>
              </div>
              <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                Interview Performance Report
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
                {report.summary}
              </p>
              {!report.is_demo_preview && (
                <p className="mt-2 text-xs text-slate-400">
                  Evaluated with <span className="font-mono text-slate-600">{report.llm_model_used}</span>
                  {report.latency_ms ? ` · ${(report.latency_ms / 1000).toFixed(2)}s` : ''}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 lg:col-span-4">
            <Link to={user ? '/setup' : '/auth'} className="btn-primary w-full">
              <PlayCircle className="h-4 w-4" />
              {user ? 'Practice Again' : 'Sign In for Full Report'}
            </Link>
            {user && (
              <Link to="/dashboard" className="btn-secondary w-full">
                <LayoutDashboard className="h-4 w-4" />
                View All Attempts
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Demo Gate */}
      {report.is_demo_preview ? (
        <div className="surface-card animate-enter-delayed mt-6 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-slate-900">
            Unlock your Missing Skills &amp; Full Feedback
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
            Because this was a quick guest demo, only your overall score preview is shown. Sign in
            or create a free account to see your full rubric radar chart, missing skills for your
            role, exact transcript quotes, study plan, and saved history every time you interview.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/auth" className="btn-primary px-6 py-3">
              Create Free Account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/demo" className="btn-secondary px-6 py-3">
              Try Another Demo
            </Link>
          </div>
        </div>
      ) : (
        <div className="animate-enter-delayed mt-6 space-y-6">
          {/* Rubric Breakdown + Radar */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="surface-card p-6 lg:col-span-7">
              <h2 className="text-lg font-bold text-slate-900">Rubric Breakdown</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Calibrated specifically for {session.experience_label}.
              </p>
              <div className="mt-5 space-y-5">
                {dimEntries.map((dim) => (
                  <div key={dim.label}>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-800">{dim.label}</span>
                      <span className="text-sm font-bold text-indigo-700">{dim.score}/100</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="progress-fill h-full rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500"
                        style={{ width: `${dim.score}%` }}
                      />
                    </div>
                    {dim.feedback && (
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                        {dim.feedback}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="surface-card flex flex-col p-6 lg:col-span-5">
              <h2 className="text-lg font-bold text-slate-900">Competency Radar</h2>
              <p className="mt-0.5 text-xs text-slate-500">Visual balance across dimensions.</p>
              <div className="mt-2 h-64 w-full flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: '#475569', fontSize: 11 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar
                      dataKey="score"
                      stroke="#5262ed"
                      fill="#818cf8"
                      fillOpacity={0.28}
                      strokeWidth={2}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Skill Gap Matrix */}
          <div className="surface-card p-6">
            <div className="mb-5 flex items-center gap-2.5">
              <Target className="h-5 w-5 text-blue-600" />
              <div>
                <h2 className="text-lg font-bold text-slate-900">Skill-Gap Analysis</h2>
                <p className="text-xs text-slate-500">
                  Compares your resume &amp; spoken answers against {session.role_title} requirements.
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Matched &amp; Demonstrated ({report.matched_skills.length})
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {report.matched_skills.length ? (
                    report.matched_skills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-emerald-800/70">
                      Mention core role tools &amp; concepts aloud during the next session to earn matches.
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  On Resume / Weakly Proven ({report.weak_skills.length})
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {report.weak_skills.length ? (
                    report.weak_skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200"
                      >
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-amber-800/70">
                      No unproven resume skills flagged in this session.
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Missing Skills Table / Cards */}
            <div className="mt-6">
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                Missing Skills for {session.role_title} ({report.missing_skills.length})
              </h3>
              {report.missing_skills.length ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {report.missing_skills.map((item) => (
                    <div
                      key={item.skill}
                      className="interactive-card rounded-2xl border border-slate-200 bg-slate-50/50 p-4 hover:border-indigo-200 hover:bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">{item.skill}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                            PRIORITY_STYLE[item.priority] || PRIORITY_STYLE.Medium
                          }`}
                        >
                          {item.priority} Priority
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">{item.reason}</p>
                      <p className="mt-2 rounded-lg bg-white px-3 py-2 text-xs font-medium text-blue-700 ring-1 ring-blue-100">
                        Next step: {item.recommendation}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-emerald-700">
                  Awesome coverage—no major missing skills flagged for this level!
                </p>
              )}
            </div>
          </div>

          {/* Evidence Quotes + Strengths/Improvements */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="surface-card p-6 lg:col-span-6">
              <div className="mb-4 flex items-center gap-2">
                <MessageSquareQuote className="h-5 w-5 text-blue-600" />
                <h2 className="text-lg font-bold text-slate-900">Transcript Evidence</h2>
              </div>
              {report.evidence_quotes.length ? (
                <div className="space-y-3">
                  {report.evidence_quotes.map((eq, i) => (
                    <div
                      key={i}
                      className={`rounded-2xl border p-4 ${
                        eq.impact === 'positive'
                          ? 'border-emerald-100 bg-emerald-50/40'
                          : 'border-amber-100 bg-amber-50/40'
                      }`}
                    >
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {eq.topic}
                      </p>
                      <blockquote className="mt-1.5 border-l-2 border-blue-400 pl-3 text-sm italic text-slate-800">
                        &ldquo;{eq.quote}&rdquo;
                      </blockquote>
                      <p className="mt-2 text-xs text-slate-600">{eq.assessment}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No direct quotes were extracted from this short session.
                </p>
              )}
            </div>

            <div className="space-y-6 lg:col-span-6">
              <div className="surface-card p-6">
                <div className="mb-3 flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-blue-600" />
                  <h2 className="text-lg font-bold text-slate-900">Key Strengths</h2>
                </div>
                <ul className="space-y-2 text-sm text-slate-700">
                  {report.strengths.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="surface-card p-6">
                <h2 className="mb-3 text-lg font-bold text-slate-900">Focus Areas to Improve</h2>
                <ul className="space-y-2 text-sm text-slate-700">
                  {report.improvements.map((imp, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                      <span>{imp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Personalized Study Plan */}
          {report.study_plan.length > 0 && (
            <div className="surface-card p-6">
              <div className="mb-4 flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-blue-600" />
                <h2 className="text-lg font-bold text-slate-900">Personalized Study Plan</h2>
              </div>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {report.study_plan.map((item, i) => (
                  <div key={i} className="interactive-card rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 hover:bg-white">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                      {item.week}
                    </span>
                    <h3 className="mt-1 text-sm font-bold text-slate-900">{item.focus}</h3>
                    <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                      {(item.actions || []).map((act, idx) => (
                        <li key={idx}>• {act}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Collapsible Transcript */}
          <div className="surface-card overflow-hidden">
            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              aria-expanded={showTranscript}
              className="flex w-full items-center justify-between px-6 py-4 text-left transition-colors hover:bg-indigo-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
            >
              <span className="text-sm font-bold text-slate-900">
                Full Interview Transcript ({session.transcript?.length || 0} turns)
              </span>
              {showTranscript ? (
                <ChevronUp className="h-4 w-4 text-slate-500" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-500" />
              )}
            </button>
            {showTranscript && (
              <div className="space-y-3 border-t border-slate-100 bg-slate-50/50 p-6">
                {(session.transcript || []).map((t, idx) => (
                  <div key={idx} className="text-sm">
                    <span
                      className={`mr-2 text-xs font-bold uppercase ${
                        t.role === 'assistant' ? 'text-blue-600' : 'text-slate-700'
                      }`}
                    >
                      {t.role === 'assistant' ? 'Interviewer:' : 'Candidate:'}
                    </span>
                    <span className="text-slate-700">{t.content}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
