import React from 'react';

export default function IntelligenceCoreFallback() {
  return (
    <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      <div
        className="absolute -top-32 left-1/4 w-[680px] h-[520px] rounded-full blur-[160px] opacity-30"
        style={{ background: 'radial-gradient(circle, rgba(129, 116, 242, 0.35), transparent 70%)' }}
      />
      <div
        className="absolute bottom-[-15%] left-[12%] w-[560px] h-[460px] rounded-full blur-[150px] opacity-25"
        style={{ background: 'radial-gradient(circle, rgba(85, 201, 232, 0.28), transparent 70%)' }}
      />
      <svg
        viewBox="0 0 900 600"
        className="absolute inset-0 w-full h-full opacity-30 dark:opacity-45"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="fallbackRibbon" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#D9E2F2" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#55C9E8" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#8174F2" stopOpacity="0.4" />
          </linearGradient>
        </defs>
        <path
          d="M 110 340 C 180 140, 380 140, 440 310 C 500 480, 690 450, 770 230"
          fill="none"
          stroke="url(#fallbackRibbon)"
          strokeWidth="36"
          strokeLinecap="round"
        />
        <path
          d="M 140 370 C 230 460, 410 390, 455 270 C 500 150, 680 170, 750 280"
          fill="none"
          stroke="#8174F2"
          strokeOpacity="0.32"
          strokeWidth="12"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
