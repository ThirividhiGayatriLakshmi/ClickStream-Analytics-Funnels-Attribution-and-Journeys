import React, { useEffect, useState } from 'react';

/**
 * Smoothly animates display of numeric KPI values without altering exact formatting or precision.
 */
export default function AnimatedCounter({ value, duration = 520 }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const raw = String(value ?? '');
    const match = raw.match(/^([^0-9.-]*)([0-9][0-9,]*(?:\.[0-9]+)?)(.*)$/);
    if (!match) {
      setDisplay(value);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setDisplay(value);
      return;
    }

    const [, prefix, numStr, suffix] = match;
    const target = Number(numStr.replace(/,/g, ''));
    if (!Number.isFinite(target)) {
      setDisplay(value);
      return;
    }

    const decimals = numStr.includes('.') ? numStr.split('.')[1].length : 0;
    let rafId = null;
    const start = performance.now();

    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = target * eased;
      const formatted = current.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
      setDisplay(`${prefix}${formatted}${suffix}`);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplay(raw);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value, duration]);

  return <span className="tabular-nums">{display}</span>;
}
