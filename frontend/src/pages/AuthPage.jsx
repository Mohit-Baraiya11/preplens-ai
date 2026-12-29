import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Loader2, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        if (fullName.trim().length < 2) {
          throw new Error('Please enter your full name.');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        await register(fullName.trim(), email.trim(), password);
        navigate('/setup');
      } else {
        await login(email.trim(), password);
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4.5rem)] max-w-5xl items-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="animate-enter grid w-full overflow-hidden rounded-[2rem] border border-indigo-100 bg-white shadow-[0_28px_80px_-40px_rgba(35,54,116,0.45)] lg:grid-cols-12">
        {/* Left brand panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-800 p-10 text-white lg:col-span-5 lg:flex">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-400/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-20 h-60 w-60 rounded-full bg-cyan-300/15 blur-3xl" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-200">
              Candidate Portal
            </p>
            <h1 className="mt-4 text-4xl font-bold leading-tight">
              Track every score and close your skill gaps.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-blue-100">
              Signed-in accounts unlock resume-tailored live interviews, complete missing-skills
              reports, transcript evidence, and full attempt history.
            </p>
          </div>

          <ul className="relative space-y-3 text-sm text-blue-50">
            {[
              'Upload PDF/DOCX resume (parsed in memory)',
              'Full score breakdown & radar chart every time',
              'Missing skills prioritized for your role & level',
              'Weekly personalized study plan',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="relative border-t border-white/15 pt-5 text-xs text-blue-100">
            Just exploring?{' '}
            <Link to="/demo" className="font-semibold text-white underline underline-offset-4 transition hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              Try a 3-min demo without signing in →
            </Link>
          </div>
        </div>

        {/* Form panel */}
        <div className="p-7 sm:p-10 lg:col-span-7">
          <div className="mb-8 flex rounded-2xl border border-slate-100 bg-slate-50 p-1.5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                mode === 'login' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:bg-white/60 hover:text-indigo-700'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                mode === 'register' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:bg-white/60 hover:text-indigo-700'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="text-3xl font-bold text-slate-900">
            {mode === 'login' ? 'Welcome back' : 'Create your free account'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {mode === 'login'
              ? 'Sign in to access your interview history and skill-gap reports.'
              : 'Start practicing with resume-aware live AI interviews.'}
          </p>

          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="full-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Aarav Sharma"
                    className="input-field pl-10"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type="password"
                  required
                  minLength={mode === 'register' ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                  className="input-field pl-10"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary mt-2 w-full py-3">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {mode === 'login' ? 'Signing in...' : 'Creating account...'}
                </>
              ) : (
                <>
                  {mode === 'login' ? 'Sign In' : 'Create Account & Start'}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Want to test first without an account?{' '}
            <Link to="/demo" className="font-semibold text-indigo-600 transition hover:text-indigo-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
              Try Demo Interview
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
