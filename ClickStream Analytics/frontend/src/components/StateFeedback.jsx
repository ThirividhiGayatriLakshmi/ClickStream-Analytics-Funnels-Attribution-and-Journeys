import React from 'react';
import { AlertCircle, Database } from 'lucide-react';
import BrandLogo from './BrandLogo';

export function LoadingSpinner({ label = 'Loading intelligence...' }) {
  return (
    <div className="space-y-6 py-4 cs-page-enter">
      <div className="flex items-center justify-center gap-3 py-2">
        <div className="animate-pulse">
          <BrandLogo compact />
        </div>
        <span className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card-surface p-5 space-y-3">
            <div className="cs-skeleton h-3 w-24" />
            <div className="cs-skeleton h-8 w-36" />
            <div className="cs-skeleton h-3 w-44" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5 h-72 cs-skeleton" />
        <div className="card-surface p-5 h-72 cs-skeleton" />
      </div>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 flex items-start justify-between gap-4 cs-page-enter">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-rose-500/15 text-rose-500 shrink-0">
          <AlertCircle className="w-4 h-4" />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-rose-900 dark:text-rose-200">Request Error</h4>
          <p className="text-sm text-rose-700 dark:text-rose-300 mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary text-xs shrink-0">
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title = 'No Data Available', description, action }) {
  return (
    <div className="card-surface relative overflow-hidden p-12 text-center flex flex-col items-center justify-center cs-page-enter">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 w-72 h-72 rounded-full blur-3xl opacity-20"
        style={{ background: 'radial-gradient(circle, #8174F2, transparent 70%)' }}
      />
      <div className="relative w-14 h-14 rounded-2xl bg-[#8174F2]/10 border border-[#8174F2]/25 flex items-center justify-center mb-4">
        <Database className="w-6 h-6 text-indigo-500 dark:text-[#55C9E8]" />
      </div>
      <h3 className="relative font-display text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
      {description && (
        <p className="relative text-sm text-slate-500 dark:text-slate-400 max-w-md mt-1.5 leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="relative mt-5">{action}</div>}
    </div>
  );
}
