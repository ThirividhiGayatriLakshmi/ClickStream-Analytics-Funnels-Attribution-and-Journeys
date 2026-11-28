import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Info, Share2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { attributionApi } from '../services/api';
import PageHeader from '../components/PageHeader';
import ChartCard from '../components/ChartCard';
import DataTable from '../components/DataTable';
import ChartTooltip from '../components/ChartTooltip';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StateFeedback';

const MODEL_TABS = [
  { id: 'first_touch', label: 'First-Touch' },
  { id: 'last_touch', label: 'Last-Touch' },
  { id: 'assisted', label: 'Assisted' },
  { id: 'linear', label: 'Linear Multi-Touch' },
  { id: 'position_based', label: 'Position-Based (40/20/40)' },
];

const COLORS = ['#8174F2', '#55C9E8', '#36C99A', '#EAB96C', '#F47C88'];

export default function Attribution() {
  const [activeModel, setActiveModel] = useState('first_touch');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [modelsData, setModelsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAttribution = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    try {
      const [ft, lt, ast, mt] = await Promise.all([
        attributionApi.firstTouch(params),
        attributionApi.lastTouch(params),
        attributionApi.assisted(params),
        attributionApi.multiTouch(params),
      ]);
      setModelsData({
        first_touch: ft,
        last_touch: lt,
        assisted: ast,
        linear: mt.linear,
        position_based: mt.position_based,
        channel_comparison: mt.channel_comparison,
        campaign_comparison: mt.campaign_comparison,
        converting_journeys_analyzed: mt.converting_journeys_analyzed,
        methodology_note: mt.methodology_note,
      });
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to compute attribution models.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadAttribution();
  }, [loadAttribution]);

  if (loading) return <LoadingSpinner label="Computing multi-touch attribution intelligence..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadAttribution} />;

  if (!modelsData || modelsData.converting_journeys_analyzed === 0) {
    return (
      <EmptyState
        title="No Converting Journeys Found"
        description="Upload events.csv containing pre-purchase touchpoints and purchase events to evaluate attribution."
      />
    );
  }

  const currentModel = modelsData[activeModel];
  const activeTabLabel = MODEL_TABS.find((t) => t.id === activeModel)?.label;

  const campaignColumns = [
    { key: 'campaign', label: 'Campaign', render: (v) => <span className="font-semibold">{v}</span> },
    { key: 'first_touch', label: 'First-Touch', render: (v) => <span className="font-mono">{v}</span> },
    { key: 'last_touch', label: 'Last-Touch', render: (v) => <span className="font-mono">{v}</span> },
    { key: 'assisted', label: 'Assisted Touches', render: (v) => <span className="font-mono">{v}</span> },
    { key: 'linear', label: 'Linear Credit', render: (v) => <span className="font-mono">{v}</span> },
    { key: 'position_based', label: 'Position-Based', render: (v) => <span className="font-mono">{v}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Marketing Intelligence"
        title="Touchpoint &amp; Channel Attribution"
        description="Compare credit allocation across First-Touch, Last-Touch, Assisted, Linear, and Position-Based (40/20/40) models."
      />

      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 space-y-0.5">
          <p className="font-semibold text-slate-900 dark:text-white">
            Descriptive Touchpoint Attribution vs. Causal Impact
          </p>
          <p className="text-slate-600 dark:text-slate-300">{modelsData.methodology_note}</p>
        </div>
      </div>

      {/* Animated Model Switcher */}
      <div className="glass-panel p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5 bg-slate-100/90 dark:bg-[#090C12]/90 p-1 rounded-xl border border-slate-200/70 dark:border-white/[0.07]">
          {MODEL_TABS.map((tab) => {
            const active = activeModel === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveModel(tab.id)}
                className={`relative px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  active ? 'text-white' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="attributionModelPill"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-600 shadow-sm"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field" />
        </div>
      </div>

      {/* Touchpoint Donut + Channel Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          glow
          className="lg:col-span-5"
          title={`${activeTabLabel} Breakdown`}
          subtitle={`${modelsData.converting_journeys_analyzed.toLocaleString()} converting journeys analyzed`}
          action={<Share2 className="w-4 h-4 text-indigo-500" />}
        >
          <div className="h-64 relative">
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-6">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Journeys</span>
              <span className="font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {modelsData.converting_journeys_analyzed.toLocaleString()}
              </span>
            </div>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={currentModel.by_touchpoint_type}
                  dataKey="credit"
                  nameKey="label"
                  cx="50%"
                  cy="46%"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={3}
                  stroke="none"
                >
                  {currentModel.by_touchpoint_type.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            {currentModel.by_touchpoint_type.map((item, idx) => (
              <div
                key={item.key}
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#090C12]/85 border border-slate-200/70 dark:border-white/[0.06] text-center"
              >
                <p className="text-[11px] font-semibold text-slate-500 capitalize">{item.label}</p>
                <p className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {item.credit.toLocaleString()}
                </p>
                <p className="text-[11px] font-mono" style={{ color: COLORS[idx % COLORS.length] }}>
                  {item.percentage}%
                </p>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard
          className="lg:col-span-7"
          title="Marketing Channel Comparison"
          subtitle="Descriptive credit allocated per traffic_source across models"
          badge="Cross-Model"
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modelsData.channel_comparison} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#64748B" opacity={0.14} horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="traffic_source" width={95} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="first_touch" name="First-Touch" fill="#8174F2" radius={[0, 4, 4, 0]} />
                <Bar dataKey="last_touch" name="Last-Touch" fill="#36C99A" radius={[0, 4, 4, 0]} />
                <Bar dataKey="linear" name="Linear" fill="#55C9E8" radius={[0, 4, 4, 0]} />
                <Bar dataKey="position_based" name="Position-Based" fill="#EAB96C" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <ChartCard title="Campaign Performance Comparison" subtitle="Touchpoint credits across all five attribution models">
        <DataTable
          columns={campaignColumns}
          rows={modelsData.campaign_comparison || []}
          searchPlaceholder="Search campaigns..."
          initialSortKey="last_touch"
        />
      </ChartCard>
    </div>
  );
}
