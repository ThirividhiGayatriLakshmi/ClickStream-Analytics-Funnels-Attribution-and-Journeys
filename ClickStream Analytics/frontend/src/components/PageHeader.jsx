import React from 'react';

export default function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2">
      <div className="space-y-1.5 min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-600 dark:text-[#55C9E8]">
            {eyebrow}
          </p>
        )}
        <h2 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-[#F4F6FA] leading-tight">
          {title}
        </h2>
        {description && (
          <p className="text-sm text-slate-500 dark:text-[#A2A9B8] max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}
