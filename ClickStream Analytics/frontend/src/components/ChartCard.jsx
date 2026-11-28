import React from 'react';

export default function ChartCard({ title, subtitle, badge, action, glow = false, className = '', children }) {
  return (
    <div className={`cs-chart-card ${className}`}>
      {glow && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full blur-3xl opacity-20 dark:opacity-25"
          style={{ background: 'radial-gradient(circle, rgba(129,116,242,0.42), transparent 70%)' }}
        />
      )}
      <div className="relative flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-[#F4F6FA] truncate">
              {title}
            </h3>
            {badge && (
              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 dark:bg-[#55C9E8]/10 text-indigo-600 dark:text-[#55C9E8] border border-indigo-500/20 dark:border-[#55C9E8]/20">
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-[#737D91] mt-0.5">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="relative flex-1 min-h-0">{children}</div>
    </div>
  );
}
