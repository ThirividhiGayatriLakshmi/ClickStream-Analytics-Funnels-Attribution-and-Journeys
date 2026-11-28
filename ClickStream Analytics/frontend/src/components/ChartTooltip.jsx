import React from 'react';

export default function ChartTooltip({ active, payload, label, valueFormatter }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="cs-dropdown-panel px-3.5 py-2.5 text-xs space-y-1.5 min-w-[140px]">
      {label !== undefined && label !== null && (
        <p className="font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-700/70 pb-1">
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const val = valueFormatter
            ? valueFormatter(entry.value, entry.name)
            : typeof entry.value === 'number'
            ? entry.value.toLocaleString()
            : entry.value;
          return (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 capitalize">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color || entry.payload?.fill || '#6366F1' }}
                />
                {entry.name || entry.dataKey}
              </span>
              <span className="font-semibold font-mono text-slate-900 dark:text-white tabular-nums">
                {val}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
