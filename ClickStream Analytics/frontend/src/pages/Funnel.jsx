import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDownRight, Download, Filter, Info, Layers, Sparkles, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { funnelApi } from '../services/api';
import PageHeader from '../components/PageHeader';
import KpiCard from '../components/KpiCard';
import ChartCard from '../components/ChartCard';
import ChartTooltip from '../components/ChartTooltip';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StateFeedback';

const STAGE_COLORS = ['#55C9E8', '#EAB96C', '#8174F2', '#36C99A'];
const SVG_STAGE_STOPS = [
  ['#55C9E8', '#6B8BF2'],
  ['#8174F2', '#55C9E8'],
  ['#36C99A', '#55C9E8'],
];

function TaperedSvgFunnel({ stages, hoveredStage, onHover }) {
  if (!stages || stages.length === 0) return null;
  const topUsers = Math.max(stages[0]?.users || 1, 1);
  const svgW = 640;
  const stageH = 66;
  const gapH = 38;
  const totalH = stages.length * stageH + (stages.length - 1) * gapH + 20;
  const cx = svgW / 2;
  const maxW = 540;
  const minW = 148;

  const widthFor = (users) => Math.max(minW, Math.round((users / topUsers) * maxW));

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${svgW} ${totalH}`} className="w-full min-w-[420px] h-auto">
        <defs>
          {stages.map((s, idx) => {
            const [c1, c2] = SVG_STAGE_STOPS[idx % SVG_STAGE_STOPS.length];
            return (
              <linearGradient key={s.stage} id={`funnelGrad-${idx}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={c1} stopOpacity="0.95" />
                <stop offset="100%" stopColor={c2} stopOpacity="0.88" />
              </linearGradient>
            );
          })}
        </defs>

        {stages.map((step, idx) => {
          const yTop = 10 + idx * (stageH + gapH);
          const yBot = yTop + stageH;
          const wTop = widthFor(step.users);
          const nextUsers = idx < stages.length - 1 ? stages[idx + 1].users : step.users * 0.84;
          const wBot = Math.max(minW - 22, idx < stages.length - 1 ? Math.round((wTop + widthFor(nextUsers)) / 2) : wTop - 26);

          const x1L = cx - wTop / 2;
          const x1R = cx + wTop / 2;
          const x2L = cx - wBot / 2;
          const x2R = cx + wBot / 2;

          const polyPath = `M ${x1L + 10} ${yTop} L ${x1R - 10} ${yTop} Q ${x1R} ${yTop} ${x1R - 2} ${yTop + 10} L ${x2R} ${yBot - 8} Q ${x2R - 2} ${yBot} ${x2R - 12} ${yBot} L ${x2L + 12} ${yBot} Q ${x2L + 2} ${yBot} ${x2L} ${yBot - 8} L ${x1L + 2} ${yTop + 10} Q ${x1L} ${yTop} ${x1L + 10} ${yTop} Z`;

          const active = hoveredStage === step.stage;

          // Flowing ribbon connector to next stage
          let ribbon = null;
          if (idx < stages.length - 1) {
            const yNext = yBot + gapH;
            const wNext = widthFor(stages[idx + 1].users);
            const x3L = cx - wNext / 2;
            const x3R = cx + wNext / 2;
            const rPath = `M ${x2L} ${yBot} C ${x2L} ${yBot + gapH * 0.55}, ${x3L} ${yNext - gapH * 0.55}, ${x3L} ${yNext} L ${x3R} ${yNext} C ${x3R} ${yNext - gapH * 0.55}, ${x2R} ${yBot + gapH * 0.55}, ${x2R} ${yBot} Z`;
            ribbon = (
              <g>
                <path d={rPath} fill={`url(#funnelGrad-${idx})`} fillOpacity="0.18" />
                <text
                  x={cx}
                  y={yBot + gapH / 2 + 4}
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono font-semibold"
                >
                  Step: {stages[idx + 1].stage_conversion_pct}%   •   Drop-off: -{stages[idx + 1].drop_off_pct}%
                </text>
              </g>
            );
          }

          return (
            <g key={step.stage}>
              {ribbon}
              <g
                onMouseEnter={() => onHover(step.stage)}
                onMouseLeave={() => onHover(null)}
                className="cursor-pointer"
                style={{
                  transform: active ? 'scale(1.015)' : 'scale(1)',
                  transformOrigin: `${cx}px ${yTop + stageH / 2}px`,
                  transition: 'transform 180ms ease',
                }}
              >
                <path
                  d={polyPath}
                  fill={`url(#funnelGrad-${idx})`}
                  stroke={active ? '#FFFFFF' : 'rgba(255,255,255,0.22)'}
                  strokeWidth={active ? 1.8 : 1}
                />
                <text x={cx} y={yTop + 26} textAnchor="middle" fill="#FFFFFF" className="text-[13px] font-bold">
                  {step.label}
                </text>
                <text x={cx} y={yTop + 46} textAnchor="middle" fill="rgba(255,255,255,0.92)" className="text-[11.5px] font-mono">
                  {step.users.toLocaleString()} users ({step.cumulative_conversion_pct}% of entry)
                </text>
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function Funnel() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [trafficSource, setTrafficSource] = useState('all');
  const [selectedEvents, setSelectedEvents] = useState([]);
  const [hoveredStage, setHoveredStage] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFunnel = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    if (trafficSource !== 'all') params.traffic_source = trafficSource;
    if (selectedEvents.length > 0) params.event_types = selectedEvents;
    try {
      const res = await funnelApi.overview(params);
      setData(res);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to compute funnel analytics.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, trafficSource, selectedEvents]);

  useEffect(() => {
    loadFunnel();
  }, [loadFunnel]);

  const toggleEventType = (evt) => {
    setSelectedEvents((prev) =>
      prev.includes(evt) ? prev.filter((item) => item !== evt) : [...prev, evt]
    );
  };

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Section', 'Stage / Transition', 'Users', 'Conversion %', 'Drop-off %'],
      ...data.independent_participation.stages.map((s) => [
        'Independent Participation',
        s.label,
        s.distinct_users,
        s.share_of_active_users_pct,
        'N/A',
      ]),
      ...data.sequential_progression.strict_funnel.map((s) => [
        'Strict Sequential Funnel',
        s.label,
        s.users,
        s.stage_conversion_pct,
        s.drop_off_pct,
      ]),
      ...data.sequential_progression.pairwise_transitions.map((p) => [
        'Pairwise Sequential',
        p.transition,
        p.converted_users,
        p.conversion_pct,
        p.drop_off_pct,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clickstream_funnel_report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <LoadingSpinner label="Analyzing sequential conversion funnels..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadFunnel} />;

  const indep = data?.independent_participation || { stages: [], total_active_users: 0 };
  const seq = data?.sequential_progression || {
    strict_funnel: [],
    pairwise_transitions: [],
    overall_sequential_conversion_pct: 0,
  };
  const sources = data?.filters?.available_traffic_sources || [];

  if (indep.total_active_users === 0) {
    return (
      <EmptyState
        title="No Funnel Events Found"
        description="Upload events.csv or widen your date/source filters."
      />
    );
  }

  const steepestDrop = [...(seq.pairwise_transitions || [])].sort(
    (a, b) => (b.drop_off_pct || 0) - (a.drop_off_pct || 0)
  )[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Conversion Intelligence"
        title="Funnel Progression &amp; Bottleneck Explorer"
        description="Compare non-nested event participation against strict chronological customer progression."
        actions={
          <button type="button" onClick={exportCsv} className="btn-secondary">
            <Download className="w-4 h-4" /> Export Funnel CSV
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-2xl border border-cyan-500/25 bg-cyan-500/[0.07] p-4 flex items-start gap-3">
          <Info className="w-5 h-5 text-cyan-500 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 space-y-1">
            <p className="font-semibold text-slate-900 dark:text-white">
              Independent Participation vs. Sequential Funnel Progression
            </p>
            <p className="text-slate-600 dark:text-slate-300">
              <strong>Independent Participation</strong> counts distinct users performing each action anywhere in the window.{' '}
              <strong>Sequential Progression</strong> requires strict chronological ordering (View ≤ Cart ≤ Purchase).
            </p>
          </div>
        </div>

        {steepestDrop && (
          <div className="lg:col-span-4 rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-4 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-semibold text-slate-900 dark:text-white">Primary Drop-Off Observed</p>
              <p className="text-slate-600 dark:text-slate-300">
                <strong>{steepestDrop.transition}</strong> shows a{' '}
                <strong className="text-rose-500 font-mono">{steepestDrop.drop_off_pct}%</strong> drop-off (
                {steepestDrop.converted_users.toLocaleString()} of {steepestDrop.from_users.toLocaleString()} users progressed).
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="glass-panel p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
              Start Date
            </label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
              End Date
            </label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
              Traffic Source
            </label>
            <select value={trafficSource} onChange={(e) => setTrafficSource(e.target.value)} className="input-field">
              <option value="all">All Sources</option>
              {sources.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {['view', 'wishlist', 'cart', 'purchase'].map((et) => (
            <button
              key={et}
              type="button"
              onClick={() => toggleEventType(et)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold capitalize border transition-all ${
                selectedEvents.includes(et)
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
              }`}
            >
              {et}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Active Funnel Users" value={indep.total_active_users.toLocaleString()} subtitle="Distinct users in scope" icon={Layers} accent="indigo" />
        <KpiCard
          title="View -> Cart (Sequential)"
          value={`${seq.pairwise_transitions[1]?.conversion_pct ?? 0}%`}
          subtitle={`${(seq.pairwise_transitions[1]?.converted_users ?? 0).toLocaleString()} users progressed`}
          icon={Filter}
          accent="cyan"
        />
        <KpiCard
          title="Cart -> Purchase (Sequential)"
          value={`${seq.pairwise_transitions[2]?.conversion_pct ?? 0}%`}
          subtitle={`Drop-off: ${seq.pairwise_transitions[2]?.drop_off_pct ?? 0}%`}
          icon={ArrowDownRight}
          accent="amber"
        />
        <KpiCard
          title="Strict End-to-End Conversion"
          value={`${seq.overall_sequential_conversion_pct}%`}
          subtitle="View -> Cart -> Purchase"
          icon={TrendingUp}
          accent="emerald"
        />
      </div>

      {/* Tapered SVG Funnel + Independent Participation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          glow
          className="lg:col-span-7"
          title="Sequential Conversion Funnel"
          subtitle={seq.definition}
          badge="Interactive SVG"
        >
          <TaperedSvgFunnel
            stages={seq.strict_funnel}
            hoveredStage={hoveredStage}
            onHover={setHoveredStage}
          />
        </ChartCard>

        <ChartCard
          className="lg:col-span-5"
          title="Independent Distinct-User Participation"
          subtitle={indep.definition}
          badge="Non-Nested"
        >
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={indep.stages}>
                <CartesianGrid strokeDasharray="3 3" stroke="#64748B" opacity={0.14} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="distinct_users" name="Distinct Users" radius={[8, 8, 0, 0]}>
                  {indep.stages.map((_, idx) => (
                    <Cell key={idx} fill={STAGE_COLORS[idx % STAGE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-3">
            {indep.stages.map((st, idx) => (
              <div
                key={st.stage}
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#090C12]/85 border border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: STAGE_COLORS[idx % STAGE_COLORS.length] }} />
                  <span className="text-xs font-semibold">{st.label}</span>
                </div>
                <span className="text-xs font-mono font-bold">{st.distinct_users.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Pairwise Transitions Table */}
      <ChartCard
        title="Pairwise Chronological Stage Transitions"
        subtitle="Users completing stage B at or after their earliest stage A timestamp"
      >
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50/90 dark:bg-slate-900/80 text-[10.5px] uppercase tracking-[0.12em] text-slate-500">
              <tr>
                <th className="px-4 py-3">Transition</th>
                <th className="px-4 py-3">Starting Users</th>
                <th className="px-4 py-3">Converted Users</th>
                <th className="px-4 py-3">Conversion Rate</th>
                <th className="px-4 py-3">Drop-Off Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {seq.pairwise_transitions.map((row) => (
                <tr key={row.transition} className="hover:bg-indigo-50/40 dark:hover:bg-indigo-500/[0.05]">
                  <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-white">{row.transition}</td>
                  <td className="px-4 py-3.5 font-mono">{row.from_users.toLocaleString()}</td>
                  <td className="px-4 py-3.5 font-mono font-semibold text-emerald-500">
                    {row.converted_users.toLocaleString()}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-24 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-cyan-400 to-emerald-500" style={{ width: `${row.conversion_pct}%` }} />
                      </div>
                      <span className="font-mono text-xs font-semibold">{row.conversion_pct}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs font-semibold text-rose-500">
                    {row.drop_off_pct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
