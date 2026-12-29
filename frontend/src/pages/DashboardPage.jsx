import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  BarChart3,
  Loader2,
  PlayCircle,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

function scoreBadgeClass(score) {
  if (score == null) return 'bg-slate-100 text-slate-600';
  if (score >= 80) return 'bg-blue-50 text-blue-700 ring-1 ring-blue-200';
  if (score >= 65) return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200';
  if (score >= 45) return 'bg-amber-50 text-amber-700 ring-1 ring-amber-200';
  return 'bg-red-50 text-red-700 ring-1 ring-red-200';
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [interviews, setInterviews] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api
      .listInterviews()
      .then(setInterviews)
      .catch((err) => setError(err.message || 'Could not load interview history.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id) => {
    try {
      await api.deleteInterview(id);
      setInterviews((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message || 'Could not delete interview.');
    }
  };

  const roleSummaries = useMemo(() => {
    const byRole = new Map();
    interviews.forEach((item) => {
      if (!byRole.has(item.role_id)) {
        byRole.set(item.role_id, {
          id: item.role_id,
          title: item.role_title,
          sessions: 0,
          scored: 0,
          scoreTotal: 0,
        });
      }
      const role = byRole.get(item.role_id);
      role.sessions += 1;
      if (item.status === 'completed' && item.overall_score != null) {
        role.scored += 1;
        role.scoreTotal += item.overall_score;
      }
    });
    return Array.from(byRole.values()).map((role) => ({
      ...role,
      average: role.scored ? Math.round(role.scoreTotal / role.scored) : null,
    }));
  }, [interviews]);

  useEffect(() => {
    setSelectedRoleId((current) => {
      if (roleSummaries.some((role) => role.id === current)) return current;
      return roleSummaries.find((role) => role.scored > 0)?.id || roleSummaries[0]?.id || '';
    });
  }, [roleSummaries]);

  const selectedRole = roleSummaries.find((role) => role.id === selectedRoleId);
  const roleInterviews = useMemo(
    () => interviews.filter((item) => item.role_id === selectedRoleId),
    [interviews, selectedRoleId]
  );
  const completed = useMemo(
    () => roleInterviews.filter((item) => item.status === 'completed' && item.overall_score != null),
    [roleInterviews]
  );

  const stats = useMemo(() => {
    if (!completed.length) {
      return { avg: 0, best: 0, totalMissing: 0 };
    }
    const sum = completed.reduce((acc, item) => acc + item.overall_score, 0);
    const best = Math.max(...completed.map((item) => item.overall_score));
    const totalMissing = completed.reduce((acc, item) => acc + (item.missing_skills_count || 0), 0);
    return {
      avg: Math.round(sum / completed.length),
      best,
      totalMissing,
    };
  }, [completed]);

  const chartData = useMemo(() => {
    return [...completed]
      .reverse()
      .map((item, idx) => ({
        label: `#${idx + 1}`,
        role: item.role_title,
        score: item.overall_score,
      }));
  }, [completed]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="animate-enter mb-9 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">
            Interview Workspace
          </p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Welcome back, {user?.full_name?.split(' ')[0] || 'Candidate'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review every mock interview score, track improvement, and revisit missing skills.
          </p>
        </div>
        <Link to="/setup" className="btn-primary px-5 py-2.5">
          <PlayCircle className="h-4 w-4" />
          Start New Interview
        </Link>
      </div>

      {error && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {!loading && roleSummaries.length > 0 && (
        <section className="animate-enter-delayed mb-7" aria-label="Performance by role">
          <h2 className="text-lg font-bold text-slate-900">Performance by Role</h2>
          <p className="mt-1 text-sm text-slate-600">
            Choose a role to see its own scores, progress, and interview history.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {roleSummaries.map((role) => {
              const selected = role.id === selectedRoleId;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setSelectedRoleId(role.id)}
                  aria-pressed={selected}
                  className={`interactive-card rounded-2xl border p-5 text-left ${
                    selected
                      ? 'border-indigo-400 bg-gradient-to-br from-indigo-50 to-blue-50 ring-2 ring-indigo-100'
                      : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/30'
                  }`}
                >
                  <span className="block text-sm font-bold text-slate-900">{role.title}</span>
                  <span className="mt-2 block text-xs font-medium text-slate-500">Average score</span>
                  <span className="mt-2 block text-2xl font-extrabold text-indigo-700">
                    {role.average == null ? '—' : `${role.average}/100`}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {role.scored} scored of {role.sessions} sessions
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* KPI Cards */}
      {selectedRole && (
        <p className="mb-3 text-sm font-semibold text-slate-700">
          Showing results for {selectedRole.title}
        </p>
      )}
      <div className="animate-enter-delayed grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card border-t-4 border-t-indigo-400 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Sessions
            </span>
            <BarChart3 className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">{roleInterviews.length}</p>
          <p className="mt-1 text-xs text-slate-500">{completed.length} scored reports</p>
        </div>

        <div className="surface-card border-t-4 border-t-sky-400 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Average Score
            </span>
            <TrendingUp className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {completed.length ? `${stats.avg}` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Out of 100 points</p>
        </div>

        <div className="surface-card border-t-4 border-t-emerald-400 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Best Score
            </span>
            <Award className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-blue-700">
            {completed.length ? `${stats.best}` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Best in this role</p>
        </div>

        <div className="surface-card border-t-4 border-t-amber-400 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Skill Gaps Flagged
            </span>
            <Target className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">{stats.totalMissing}</p>
          <p className="mt-1 text-xs text-slate-500">Across this role's scored sessions</p>
        </div>
      </div>

      {/* Score Trend Chart */}
      {chartData.length >= 2 && (
        <div className="surface-card mt-6 p-6">
          <h2 className="text-lg font-bold text-slate-900">Score Trend Over Time</h2>
          <p className="text-xs text-slate-500">Track progress for {selectedRole?.title}.</p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 16px rgba(15,23,42,0.08)',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#5262ed"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#5262ed' }}
                  activeDot={{ r: 7 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* History Table */}
      <div className="surface-card mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">Interview History</h2>
          <span className="text-xs font-medium text-slate-500">{roleInterviews.length} for this role</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-14 text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-600" />
            Loading history...
          </div>
        ) : interviews.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <PlayCircle className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-bold text-slate-900">No interviews yet</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
              Launch your first mock interview to get a detailed score breakdown and missing-skills
              roadmap.
            </p>
            <Link to="/setup" className="btn-primary mt-5">
              Start First Interview
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Level</th>
                  <th className="px-4 py-3.5">Score</th>
                  <th className="px-4 py-3.5">Missing Skills</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roleInterviews.map((item) => {
                  const isDone = item.status === 'completed';
                  return (
                    <tr key={item.id} className="transition-colors hover:bg-indigo-50/50">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-900">{item.role_title}</p>
                        <p className="text-xs text-slate-500">{item.candidate_name}</p>
                      </td>
                      <td className="px-4 py-4">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-700">
                          {item.experience_level}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        {isDone ? (
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${scoreBadgeClass(
                              item.overall_score
                            )}`}
                          >
                            {item.overall_score}/100
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                            In Progress
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {isDone ? `${item.missing_skills_count} flagged` : '—'}
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-500">
                        {new Date(item.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={isDone ? `/results/${item.id}` : `/interview/${item.id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                          >
                            {isDone ? 'View Report' : 'Resume'}
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            title="Delete session"
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
