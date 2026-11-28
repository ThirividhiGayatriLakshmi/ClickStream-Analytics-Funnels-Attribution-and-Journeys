import React, { useEffect, useState } from 'react';
import { Database, LogOut, Moon, RefreshCw, ShieldCheck, Sun, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { healthApi } from '../services/api';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';

export default function Settings() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [health, setHealth] = useState(null);
  const [checking, setChecking] = useState(false);

  const checkHealth = async () => {
    setChecking(true);
    try {
      const res = await healthApi.check();
      setHealth(res);
    } catch {
      setHealth({ status: 'unreachable', database: 'unreachable' });
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        eyebrow="Preferences"
        title="Workspace Settings"
        description="Manage your Intelligence in Motion theme, inspect live MongoDB connectivity, and review your authenticated role."
      />

      <div className="card-surface p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Account Profile</h3>
            <p className="text-xs text-slate-500">Authenticated JWT session details</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#090C12]/85 border border-slate-200/70 dark:border-white/[0.06]">
            <p className="text-xs text-slate-500 dark:text-[#737D91]">Full Name</p>
            <p className="text-sm font-semibold mt-1">{user?.full_name}</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#090C12]/85 border border-slate-200/70 dark:border-white/[0.06]">
            <p className="text-xs text-slate-500 dark:text-[#737D91]">Email</p>
            <p className="text-sm font-semibold mt-1 truncate">{user?.email}</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#090C12]/85 border border-slate-200/70 dark:border-white/[0.06]">
            <p className="text-xs text-slate-500 dark:text-[#737D91]">Role</p>
            <div className="mt-1.5">
              <StatusBadge value={user?.role} />
            </div>
          </div>
        </div>
      </div>

      <div className="card-surface p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#EAB96C]/10 text-[#EAB96C] border border-[#EAB96C]/20">
            {theme === 'dark' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F4F6FA]">Interface Theme</h3>
            <p className="text-xs text-slate-500 dark:text-[#A2A9B8]">
              Active theme: <strong>{theme === 'dark' ? 'Obsidian Intelligence (Dark)' : 'Crystal Intelligence (Light)'}</strong>
            </p>
          </div>
        </div>
        <button type="button" onClick={toggleTheme} className="btn-secondary">
          {theme === 'dark' ? <Sun className="w-4 h-4 text-[#EAB96C]" /> : <Moon className="w-4 h-4 text-[#8174F2]" />}
          Switch to {theme === 'dark' ? 'Crystal Light' : 'Obsidian Dark'}
        </button>
      </div>

      <div className="card-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#55C9E8]/10 text-[#55C9E8] border border-[#55C9E8]/20">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F4F6FA]">API &amp; MongoDB Connectivity</h3>
              <p className="text-xs text-slate-500 dark:text-[#A2A9B8]">Live diagnostics from /api/health</p>
            </div>
          </div>
          <button type="button" onClick={checkHealth} disabled={checking} className="btn-secondary">
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} /> Re-check Health
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#090C12]/85 border border-slate-200/70 dark:border-white/[0.06]">
            <p className="text-xs text-slate-500 dark:text-[#737D91]">API Status</p>
            <p className="text-sm font-bold capitalize mt-1">{health?.status || 'checking...'}</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#090C12]/85 border border-slate-200/70 dark:border-white/[0.06]">
            <p className="text-xs text-slate-500 dark:text-[#737D91]">MongoDB State</p>
            <p className={`text-sm font-bold capitalize mt-1 ${health?.database === 'connected' ? 'text-[#36C99A]' : 'text-[#EAB96C]'}`}>
              {health?.database || 'checking...'}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#090C12]/85 border border-slate-200/70 dark:border-white/[0.06]">
            <p className="text-xs text-slate-500 dark:text-[#737D91]">Target Database</p>
            <p className="text-sm font-mono font-semibold mt-1">{health?.database_name || '—'}</p>
          </div>
        </div>
      </div>

      <div className="card-surface p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-500 border border-rose-500/20">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Session Management</h3>
            <p className="text-xs text-slate-500">Sign out and clear your local JWT token</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 rounded-lg border border-rose-500/30 px-4 py-2 text-sm font-medium text-rose-500 hover:bg-rose-500/10 transition-colors"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>
    </div>
  );
}
