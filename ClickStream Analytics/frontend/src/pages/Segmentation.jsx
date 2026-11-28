import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Play, ShieldAlert, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { segmentationApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import PageHeader from '../components/PageHeader';
import ChartCard from '../components/ChartCard';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import ChartTooltip from '../components/ChartTooltip';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StateFeedback';

const SEGMENT_COLORS = {
  'High Value Customer': '#36C99A',
  'Potential Customer': '#8174F2',
  Browser: '#55C9E8',
  'Low Engagement': '#737D91',
};

export default function Segmentation() {
  const toast = useToast();
  const [method, setMethod] = useState('behavioral');
  const [nClusters, setNClusters] = useState(4);
  const [overview, setOverview] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [segmentFilter, setSegmentFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, cust] = await Promise.all([
        segmentationApi.overview(),
        segmentationApi.customers({ segment: segmentFilter, limit: 200 }),
      ]);
      setOverview(ov);
      setCustomers(cust.items || []);
      setTotalCustomers(cust.total || 0);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load segmentation analytics.');
    } finally {
      setLoading(false);
    }
  }, [segmentFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRun = async () => {
    setRunning(true);
    setError('');
    try {
      const res = await segmentationApi.run({ method, n_clusters: Number(nClusters) });
      setOverview(res);
      const cust = await segmentationApi.customers({ segment: segmentFilter, limit: 200 });
      setCustomers(cust.items || []);
      setTotalCustomers(cust.total || 0);
      toast.success(
        'Segmentation Updated',
        `Computed ${res.total_customers.toLocaleString()} customer profiles (${method}).`
      );
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to execute segmentation.';
      setError(msg);
      toast.error('Segmentation Error', msg);
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <LoadingSpinner label="Evaluating customer behavioral segments..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadData} />;

  if (!overview || overview.total_customers === 0) {
    return (
      <EmptyState
        title="No Customer Features Computed Yet"
        description="Upload users.csv, events.csv, or orders.csv to compute customer behavioral segments."
      />
    );
  }

  const customerColumns = [
    { key: 'user_id', label: 'User ID', render: (v) => <span className="font-mono font-semibold">{v}</span> },
    { key: 'segment', label: 'Segment', render: (v) => <StatusBadge value={v} /> },
    { key: 'total_views', label: 'Views', render: (v) => <span className="font-mono">{v}</span> },
    { key: 'wishlist_count', label: 'Wishlist', render: (v) => <span className="font-mono">{v}</span> },
    { key: 'cart_count', label: 'Cart', render: (v) => <span className="font-mono">{v}</span> },
    { key: 'purchase_count', label: 'Purchases', render: (v) => <span className="font-mono">{v}</span> },
    { key: 'total_spending', label: 'Total Spend', render: (v) => <span className="font-mono font-semibold">${Number(v || 0).toFixed(2)}</span> },
    { key: 'avg_order_value', label: 'AOV', render: (v) => <span className="font-mono">${Number(v || 0).toFixed(2)}</span> },
    { key: 'recency_days', label: 'Recency (d)', render: (v) => <span className="font-mono">{v}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Intelligence Explorer"
        title="Customer Segmentation &amp; Clustering"
        description="Inspect interpretable behavioral segments or run standardized K-Means clustering with Silhouette, Davies-Bouldin, and Calinski-Harabasz validation."
      />

      {/* Execution & Validation Bar */}
      <div className="card-surface p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3.5">
          <div>
            <label className="block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
              Segmentation Method
            </label>
            <select value={method} onChange={(e) => setMethod(e.target.value)} className="input-field">
              <option value="behavioral">Interpretable Behavioral Rules</option>
              <option value="kmeans">K-Means Clustering (Validated)</option>
            </select>
          </div>
          {method === 'kmeans' && (
            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                Clusters (k)
              </label>
              <input
                type="number"
                min={2}
                max={6}
                value={nClusters}
                onChange={(e) => setNClusters(e.target.value)}
                className="input-field w-24 font-mono"
              />
            </div>
          )}
          <button type="button" onClick={handleRun} disabled={running} className="btn-primary">
            <Play className="w-4 h-4" />
            {running ? 'Running...' : 'Run Segmentation'}
          </button>
        </div>

        <div className="text-xs">
          {overview.clusters_validated && overview.validation_metrics ? (
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-300 bg-emerald-500/10 px-3.5 py-2.5 rounded-xl border border-emerald-500/25">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="font-medium">
                <strong>Validated K-Means:</strong> Silhouette {overview.validation_metrics.silhouette_score} •
                Davies-Bouldin {overview.validation_metrics.davies_bouldin_index} •
                Calinski-Harabasz {overview.validation_metrics.calinski_harabasz_index}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#090E1A]/80 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-500" />
              <span>
                Rule-based behavioral segmentation active ({overview.total_customers.toLocaleString()} users). Run K-Means to calculate cluster validation metrics.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Distinct Segment Identity Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {overview.segments.map((seg) => {
          const color = SEGMENT_COLORS[seg.segment] || '#8174F2';
          return (
            <div key={seg.segment} className="card-surface card-interactive p-5 relative overflow-hidden space-y-3">
              <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ backgroundColor: color }} />
              <div className="flex items-center justify-between gap-2">
                <StatusBadge value={seg.segment} />
                <Users className="w-4 h-4 text-slate-400" />
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {seg.customer_count.toLocaleString()}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">{seg.share_pct}% of customer base</p>
              </div>
              <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>Avg Spend: <strong className="font-mono text-slate-800 dark:text-slate-200">${seg.avg_spending}</strong></span>
                <span>Avg Views: <strong className="font-mono text-slate-800 dark:text-slate-200">{seg.avg_views}</strong></span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts: Donut + Bar + Genuine Customer Cluster Scatter */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard title="Segment Distribution" subtitle="Cohort share across customer base">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={overview.segments}
                  dataKey="customer_count"
                  nameKey="segment"
                  cx="50%"
                  cy="48%"
                  innerRadius={54}
                  outerRadius={88}
                  paddingAngle={3}
                  stroke="none"
                >
                  {overview.segments.map((s, idx) => (
                    <Cell key={idx} fill={SEGMENT_COLORS[s.segment] || '#8174F2'} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Segment Volume Comparison" subtitle="Customers per behavioral cohort">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview.segments}>
                <CartesianGrid strokeDasharray="3 3" stroke="#737D91" opacity={0.14} vertical={false} />
                <XAxis dataKey="segment" tick={{ fontSize: 10, fill: '#737D91' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#737D91' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="customer_count" name="Customers" radius={[6, 6, 0, 0]}>
                  {overview.segments.map((s, idx) => (
                    <Cell key={idx} fill={SEGMENT_COLORS[s.segment] || '#8174F2'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard glow title="Cluster Scatter (Views vs. Spend)" subtitle="Genuine customer-level feature space">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="#737D91" opacity={0.14} />
                <XAxis type="number" dataKey="total_views" name="Views" tick={{ fontSize: 11, fill: '#737D91' }} axisLine={false} tickLine={false} />
                <YAxis type="number" dataKey="total_spending" name="Spending ($)" tick={{ fontSize: 11, fill: '#737D91' }} axisLine={false} tickLine={false} />
                <ZAxis type="number" dataKey="purchase_count" range={[35, 180]} name="Purchases" />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Scatter name="High Value" data={customers.filter((c) => c.segment === 'High Value Customer')} fill="#36C99A" />
                <Scatter name="Potential" data={customers.filter((c) => c.segment === 'Potential Customer')} fill="#8174F2" />
                <Scatter name="Browser" data={customers.filter((c) => c.segment === 'Browser')} fill="#55C9E8" />
                <Scatter name="Low Engagement" data={customers.filter((c) => c.segment === 'Low Engagement')} fill="#737D91" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Segment Characteristics Table */}
      <ChartCard title="Segment Characteristics Comparison" subtitle="Mean behavioral metrics per cohort">
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50/90 dark:bg-slate-900/80 text-[10.5px] uppercase tracking-[0.12em] text-slate-500">
              <tr>
                <th className="px-4 py-3">Segment</th>
                <th className="px-4 py-3">Customers</th>
                <th className="px-4 py-3">Share</th>
                <th className="px-4 py-3">Avg Views</th>
                <th className="px-4 py-3">Avg Wishlist</th>
                <th className="px-4 py-3">Avg Cart</th>
                <th className="px-4 py-3">Avg Purchases</th>
                <th className="px-4 py-3">Avg Spending</th>
                <th className="px-4 py-3">Total Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {overview.segments.map((s) => (
                <tr key={s.segment} className="hover:bg-indigo-50/40 dark:hover:bg-indigo-500/[0.05]">
                  <td className="px-4 py-3"><StatusBadge value={s.segment} /></td>
                  <td className="px-4 py-3 font-mono font-semibold">{s.customer_count.toLocaleString()}</td>
                  <td className="px-4 py-3 font-mono">{s.share_pct}%</td>
                  <td className="px-4 py-3 font-mono">{s.avg_views}</td>
                  <td className="px-4 py-3 font-mono">{s.avg_wishlist}</td>
                  <td className="px-4 py-3 font-mono">{s.avg_cart}</td>
                  <td className="px-4 py-3 font-mono">{s.avg_purchases}</td>
                  <td className="px-4 py-3 font-mono">${s.avg_spending.toLocaleString()}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-emerald-500">${s.total_revenue.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      {/* Customer-Level Table */}
      <ChartCard
        title={`Customer-Level Details (${totalCustomers.toLocaleString()} matching)`}
        subtitle="Filter by segment or search individual user profiles"
        action={
          <select value={segmentFilter} onChange={(e) => setSegmentFilter(e.target.value)} className="input-field max-w-xs">
            <option value="all">All Segments</option>
            {overview.segments.map((s) => (
              <option key={s.segment} value={s.segment}>{s.segment}</option>
            ))}
          </select>
        }
      >
        <DataTable
          columns={customerColumns}
          rows={customers}
          searchPlaceholder="Filter loaded customers by user_id..."
          initialSortKey="total_spending"
        />
      </ChartCard>
    </div>
  );
}
