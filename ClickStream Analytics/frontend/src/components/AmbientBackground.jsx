import React from 'react';

/**
 * Restrained studio atmospheric backdrop for the authenticated analytics workspace.
 * Avoids distracting particle clutter over data tables and charts.
 */
export default function AmbientBackground() {
  return (
    <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      {/* Soft top architectural radial light */}
      <div
        className="absolute -top-48 left-1/4 w-[760px] h-[460px] rounded-full blur-[160px] opacity-30 dark:opacity-25"
        style={{ background: 'radial-gradient(circle, rgba(129, 116, 242, 0.32), transparent 70%)' }}
      />
      <div
        className="absolute top-1/3 -right-40 w-[620px] h-[520px] rounded-full blur-[160px] opacity-20 dark:opacity-18"
        style={{ background: 'radial-gradient(circle, rgba(85, 201, 232, 0.26), transparent 70%)' }}
      />

      {/* Subtle fine grain for tactile depth */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.018] dark:opacity-[0.03]" xmlns="http://www.w3.org/2000/svg">
        <filter id="csObsidianNoise">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#csObsidianNoise)" />
      </svg>
    </div>
  );
}
