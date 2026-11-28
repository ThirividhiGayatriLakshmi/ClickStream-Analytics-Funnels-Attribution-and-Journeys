import React from 'react';

/**
 * Custom continuous-ribbon brand mark representing clickstreams transforming into intelligence.
 * Supports compact, monochrome, dark, and light variants.
 */
export default function BrandLogo({
  compact = false,
  size = 'md',
  monochrome = false,
  tone = 'auto',
}) {
  const dim = size === 'lg' ? 'w-10 h-10' : 'w-9 h-9';
  const uid = React.useId().replace(/:/g, '');

  const labelCls =
    tone === 'dark'
      ? 'text-white'
      : tone === 'light'
      ? 'text-slate-900'
      : 'text-slate-900 dark:text-white';

  const subCls =
    tone === 'dark'
      ? 'text-[#A2A9B8]'
      : tone === 'light'
      ? 'text-slate-500'
      : 'text-slate-500 dark:text-[#A2A9B8]';

  return (
    <div className="inline-flex items-center gap-3 min-w-0 select-none">
      <svg viewBox="0 0 40 40" className={`${dim} shrink-0`} aria-hidden="true">
        <defs>
          <linearGradient id={`ribA-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={monochrome ? 'currentColor' : '#D9E2F2'} />
            <stop offset="52%" stopColor={monochrome ? 'currentColor' : '#55C9E8'} />
            <stop offset="100%" stopColor={monochrome ? 'currentColor' : '#8174F2'} />
          </linearGradient>
          <linearGradient id={`ribB-${uid}`} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={monochrome ? 'currentColor' : '#8174F2'} />
            <stop offset="100%" stopColor={monochrome ? 'currentColor' : '#55C9E8'} stopOpacity="0.35" />
          </linearGradient>
        </defs>

        <rect
          width="40"
          height="40"
          rx="11"
          fill={tone === 'light' ? '#0F172A' : '#090C12'}
          stroke="rgba(217, 226, 242, 0.14)"
          strokeWidth="1"
        />

        {/* Continuous sculptural ribbon loops */}
        <path
          d="M9 24.5 C9 15.5, 15.5 11.5, 20.5 16.5 C25 21, 31 16.5, 31 11.5"
          fill="none"
          stroke={`url(#ribA-${uid})`}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M9 28.5 C15.5 28.5, 19 22, 24 23.2 C27.5 24, 31 20.5, 31 16.5"
          fill="none"
          stroke={`url(#ribB-${uid})`}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      {!compact && (
        <div className="min-w-0 leading-none">
          <p className={`font-display text-[13px] font-semibold tracking-[0.18em] uppercase truncate ${labelCls}`}>
            CLICKSTREAM
          </p>
          <p className={`text-[10.5px] font-normal tracking-wide truncate mt-1 ${subCls}`}>
            Analytics Intelligence
          </p>
        </div>
      )}
    </div>
  );
}
