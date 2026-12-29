import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  FileText,
  GraduationCap,
  Info,
  Loader2,
  MessageSquare,
  Rocket,
  Sparkles,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const LEVEL_ICONS = {
  beginner: Sparkles,
  internship: GraduationCap,
  entry: Rocket,
  experienced: Briefcase,
};

export default function SetupPage({ isDemo = false }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [roles, setRoles] = useState([]);
  const [levels, setLevels] = useState([]);
  const [config, setConfig] = useState(null);
  const [loadingMeta, setLoadingMeta] = useState(true);

  const [candidateName, setCandidateName] = useState(user?.full_name || '');
  const [roleId, setRoleId] = useState('genai-engineer');
  const [levelId, setLevelId] = useState(isDemo ? 'beginner' : 'internship');
  const [interviewMode, setInterviewMode] = useState('auto');
  const [resumeFile, setResumeFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.full_name && !candidateName) {
      setCandidateName(user.full_name);
    }
  }, [user, candidateName]);

  useEffect(() => {
    Promise.all([api.getRoles(), api.getConfigStatus()])
      .then(([meta, cfg]) => {
        setRoles(meta.roles || []);
        setLevels(meta.experience_levels || []);
        setConfig(cfg);
      })
      .catch(() => setError('Could not load roles from the backend. Is FastAPI running?'))
      .finally(() => setLoadingMeta(false));
  }, []);

  const handleFilePick = (file) => {
    if (!file) return;
    const okExt = /\.(pdf|docx|txt)$/i.test(file.name);
    if (!okExt) {
      setError('Please upload a PDF, DOCX, or TXT resume.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Resume must be under 5 MB.');
      return;
    }
    setError('');
    setResumeFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (candidateName.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('candidate_name', candidateName.trim());
      formData.append('role_id', roleId);
      formData.append('experience_level', levelId);
      formData.append('interview_mode', interviewMode);

      let session;
      if (resumeFile) {
        formData.append('resume', resumeFile);
      }
      if (isDemo) {
        session = await api.createDemoInterview(formData);
      } else {
        session = await api.createFullInterview(formData);
      }
      navigate(`/interview/${session.id}`);
    } catch (err) {
      setError(err.message || 'Could not start interview. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedRole = roles.find((r) => r.id === roleId);

  if (loadingMeta) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          Preparing interview setup...
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="animate-enter mb-9 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow">
            {isDemo ? 'Free Demo Mode · 3 Min Cap' : 'Full Resume-Aware Interview'}
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-950 sm:text-[44px]">
            {isDemo ? 'Try a quick AI mock interview' : 'Set up your interview session'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {isDemo
              ? 'No login needed. Pick your role and level to test the live experience. Sign in anytime to upload your resume and save full skill-gap reports.'
              : 'Tell us your name, goal level, and target role—then attach your resume so the AI asks tailored project questions.'}
          </p>
        </div>

        {isDemo && !user && (
          <Link to="/auth" className="btn-secondary text-sm">
            Sign In for Full Reports
          </Link>
        )}
      </div>

      {isDemo && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 px-4 py-3.5 text-sm text-blue-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <p>
            Demo interviews are capped at <strong>3 minutes</strong> and show your overall score
            preview at the end. Create a free account to unlock resume parsing, missing skills
            analysis, transcript evidence, and saved history.
          </p>
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="animate-enter-delayed space-y-6">
        {/* Step 1: Name & Level */}
        <section className="surface-card p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
              1
            </span>
            <h2 className="text-lg font-bold text-slate-900">Candidate Details</h2>
          </div>

          <div className="max-w-md">
            <label htmlFor="candidate-name" className="mb-1.5 block text-sm font-medium text-slate-700">
              Your Name
            </label>
            <input
              id="candidate-name"
              type="text"
              required
              value={candidateName}
              onChange={(e) => setCandidateName(e.target.value)}
              placeholder="e.g., Rohan Patel"
              className="input-field"
            />
          </div>

          <div className="mt-6">
            <p className="mb-2.5 text-sm font-medium text-slate-700">
              Where are you in your journey?
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {levels.map((lvl) => {
                const Icon = LEVEL_ICONS[lvl.id] || Sparkles;
                const active = levelId === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setLevelId(lvl.id)}
                    aria-pressed={active}
                    className={`interactive-card flex flex-col items-start rounded-2xl border p-4 text-left ${
                      active
                        ? 'border-indigo-500 bg-gradient-to-br from-indigo-50 to-white ring-2 ring-indigo-100 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40'
                    }`}
                  >
                    <span
                      className={`mb-2.5 inline-flex h-9 w-9 items-center justify-center rounded-xl ${
                        active ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-sm font-bold text-slate-900">{lvl.label}</span>
                    <span className="mt-1 text-xs leading-relaxed text-slate-500">
                      {lvl.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Step 2: Role Selector */}
        <section className="surface-card p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
              2
            </span>
            <h2 className="text-lg font-bold text-slate-900">Select Target Role</h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {roles.map((role) => {
              const active = roleId === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setRoleId(role.id)}
                  aria-pressed={active}
                  className={`interactive-card flex flex-col items-start rounded-2xl border p-4 text-left ${
                    active
                      ? 'border-indigo-500 bg-gradient-to-br from-indigo-50 to-white ring-2 ring-indigo-100 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {role.category}
                    </span>
                    {active && <CheckCircle2 className="h-4 w-4 text-indigo-600" />}
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-slate-900">{role.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{role.tagline}</p>
                </button>
              );
            })}
          </div>

          {selectedRole && (
            <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Core skills evaluated for {selectedRole.title}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedRole.core_skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-blue-700 ring-1 ring-blue-100"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Step 3: Resume Upload + Interview Mode */}
        <section className="surface-card p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
              3
            </span>
            <h2 className="text-lg font-bold text-slate-900">Upload Resume &amp; Interview Mode</h2>
          </div>

          <div className="mb-6">
            <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleFilePick(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                }}
                className={`interactive-card cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  dragActive
                    ? 'border-indigo-500 bg-indigo-50'
                    : resumeFile
                      ? 'border-emerald-300 bg-emerald-50/40'
                      : 'border-slate-300 bg-gradient-to-br from-slate-50 to-indigo-50/40 hover:border-indigo-400 hover:bg-indigo-50/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt"
                  className="hidden"
                  onChange={(e) => handleFilePick(e.target.files?.[0])}
                />

                {resumeFile ? (
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-semibold text-slate-900">{resumeFile.name}</p>
                      <p className="text-xs text-slate-500">
                        {(resumeFile.size / 1024).toFixed(1)} KB · Parsed securely in memory
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setResumeFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="ml-2 rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-red-600"
                      title="Remove resume"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                      <Upload className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      Drop your resume here or click to browse
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Optional · PDF, DOCX, or TXT up to 5 MB (never stored as files on disk)
                    </p>
                  </>
                )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setInterviewMode('auto')}
              aria-pressed={interviewMode === 'auto'}
              className={`interactive-card flex items-start gap-3 rounded-2xl border p-4 text-left ${
                interviewMode === 'auto'
                  ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-100'
                  : 'border-slate-200 bg-white hover:border-indigo-300'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  interviewMode === 'auto' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Video className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Live AI Avatar (Beyond Presence)
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {config?.beyond_presence_configured
                    ? 'Connected! Launches a real-time video interviewer.'
                    : 'Auto-uses Practice Mode until BEY_API_KEY & BEY_AVATAR_ID are set.'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setInterviewMode('simulation')}
              aria-pressed={interviewMode === 'simulation'}
              className={`interactive-card flex items-start gap-3 rounded-2xl border p-4 text-left ${
                interviewMode === 'simulation'
                  ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-100'
                  : 'border-slate-200 bg-white hover:border-indigo-300'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  interviewMode === 'simulation'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <MessageSquare className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Interactive Voice / Text Mode
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Uses Groq LLM + browser speech without spending avatar minutes.
                </p>
              </div>
            </button>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <p className="text-xs text-slate-500">
            {config?.groq_configured
              ? 'Groq LLM connected for dynamic questions & rubric scoring.'
              : 'Resume analysis requires Groq. Add GROQ_API_KEY in backend/.env before uploading a resume.'}
          </p>
          <button type="submit" disabled={submitting} className="btn-primary px-7 py-3 text-base">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {isDemo ? 'Launching Demo...' : 'Analyzing Resume & Starting...'}
              </>
            ) : (
              <>
                Start Interview Room
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
