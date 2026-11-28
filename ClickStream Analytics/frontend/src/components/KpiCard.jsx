import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer } from 'recharts';
import AnimatedCounter from './AnimatedCounter';

const ACCENT_CONFIG = {
  brand: {
    bar: 'cs-kpi-accent-indigo',
    iconBg: 'bg-indigo-500/12 text-indigo-600 dark:bg-[#8174F2]/15 dark:text-[#8174F2]',
    stroke: '#8174F2',
    glow: 'rgba(129, 116, 242, 0.14)',
  },
  indigo: {
    bar: 'cs-kpi-accent-indigo',
    iconBg: 'bg-indigo-500/12 text-indigo-600 dark:bg-[#8174F2]/15 dark:text-[#8174F2]',
    stroke: '#8174F2',
    glow: 'rgba(129, 116, 242, 0.14)',
  },
  sky: {
    bar: 'cs-kpi-accent-cyan',
    iconBg: 'bg-cyan-500/12 text-cyan-700 dark:bg-[#55C9E8]/15 dark:text-[#55C9E8]',
    stroke: '#55C9E8',
    glow: 'rgba(85, 201, 232, 0.14)',
  },
  cyan: {
    bar: 'cs-kpi-accent-cyan',
    iconBg: 'bg-cyan-500/12 text-cyan-700 dark:bg-[#55C9E8]/15 dark:text-[#55C9E8]',
    stroke: '#55C9E8',
    glow: 'rgba(85, 201, 232, 0.14)',
  },
  emerald: {
    bar: 'cs-kpi-accent-emerald',
    iconBg: 'bg-emerald-500/12 text-emerald-700 dark:bg-[#36C99A]/15 dark:text-[#36C99A]',
    stroke: '#36C99A',
    glow: 'rgba(54, 201, 154, 0.14)',
  },
  amber: {
    bar: 'cs-kpi-accent-amber',
    iconBg: 'bg-amber-500/12 text-amber-700 dark:bg-[#EAB96C]/15 dark:text-[#EAB96C]',
    stroke: '#EAB96C',
    glow: 'rgba(234, 185, 108, 0.14)',
  },
  purple: {
    bar: 'cs-kpi-accent-purple',
    iconBg: 'bg-violet-500/12 text-violet-700 dark:bg-[#8174F2]/15 dark:text-[#D9E2F2]',
    stroke: '#D9E2F2',
    glow: 'rgba(217, 226, 242, 0.12)',
  },
};

export default function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'brand',
  trend,
  sparklineData,
  sparklineKey,
  featured = false,
}) {
  const cfg = ACCENT_CONFIG[accent] || ACCENT_CONFIG.brand;
  const hasSparkline = Array.isArray(sparklineData) && sparklineData.length > 1 && sparklineKey;

  return (
    <div
      className={`card-surface card-interactive group relative overflow-hidden p-5 flex flex-col justify-between ${
        featured ? 'min-h-[168px]' : 'min-h-[132px]'
      }`}
    >
      <div className={`absolute top-0 left-0 right-0 h-[2px] ${cfg.bar} opacity-85`} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 w-32 h-32 rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: cfg.glow }}
      />

      <div className="relative flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 truncate">
          {title}
        </p>
        {Icon && (
          <div className={`p-2 rounded-xl shrink-0 transition-transform duration-200 group-hover:scale-105 ${cfg.iconBg}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="relative mt-2.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p
            className={`font-display font-bold tracking-tight text-slate-900 dark:text-white leading-none ${
              featured ? 'text-3xl sm:text-[34px]' : 'text-2xl sm:text-[27px]'
            }`}
          >
            <AnimatedCounter value={value} />
          </p>
          {trend && (
            <span className="mt-2 inline-flex items-center gap-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <ArrowUpRight className="w-3 h-3" />
              {trend}
            </span>
          )}
        </div>

        {hasSparkline && (
          <div className="w-24 h-10 shrink-0 opacity-85 group-hover:opacity-100 transition-opacity">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sparklineData}>
                <Line
                  type="monotone"
                  dataKey={sparklineKey}
                  stroke={cfg.stroke}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {subtitle && (
        <p className="relative text-xs text-slate-500 dark:text-slate-400 mt-2.5 truncate">
          {subtitle}
        </p>
      )}
    </div>
  );
}
