import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, PlayCircle, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isActive = (path) =>
    location.pathname === path
      ? 'text-indigo-700 bg-indigo-50 font-semibold shadow-[inset_0_0_0_1px_rgba(99,102,241,0.09)]'
      : 'text-slate-600 hover:text-indigo-700 hover:bg-indigo-50/70';

  return (
    <header className="sticky top-0 z-40 border-b border-white/70 bg-white/80 shadow-[0_1px_18px_rgba(45,65,120,0.05)] backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
          <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#3156df] via-[#5961e9] to-[#20a9ba] text-white shadow-[0_9px_18px_-8px_rgba(50,78,210,0.75)] transition duration-300 group-hover:rotate-[-8deg] group-hover:scale-105">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-[17px] font-extrabold tracking-tight text-slate-950">
              PrepLens <span className="text-indigo-600">AI</span>
            </span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 sm:block">
              Practice with purpose
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2" aria-label="Main navigation">
          {user ? (
            <>
              <Link
                to="/dashboard"
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${isActive('/dashboard')}`}
                aria-current={location.pathname === '/dashboard' ? 'page' : undefined}
              >
                <LayoutDashboard className="h-4 w-4" />
                <span className="hidden sm:inline">Dashboard</span>
              </Link>
              <Link
                to="/setup"
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${isActive('/setup')}`}
                aria-current={location.pathname === '/setup' ? 'page' : undefined}
              >
                <PlayCircle className="h-4 w-4" />
                <span>New Interview</span>
              </Link>
              <div className="ml-1 hidden items-center gap-2 border-l border-slate-200 pl-3 md:flex">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-100 to-cyan-100 text-xs font-bold text-indigo-700 ring-2 ring-white">
                  {user.full_name?.slice(0, 1).toUpperCase()}
                </div>
                <span className="max-w-[130px] truncate text-sm font-medium text-slate-700">
                  {user.full_name}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/demo"
                className={`rounded-xl px-3 py-2 text-sm font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${isActive('/demo')}`}
              >
                Try Demo
              </Link>
              <Link to="/auth" className="btn-primary py-2 px-4 text-sm">
                Sign In
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
