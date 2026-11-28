import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Calendar,
  Clock,
  CreditCard,
  DollarSign,
  Package,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { dashboardApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import KpiCard from '../components/KpiCard';
import ChartCard from '../components/ChartCard';
import AnimatedCounter from '../components/AnimatedCounter';
import DataTable from '../components/DataTable';
import StatusBadge from '../components/StatusBadge';
import ChartTooltip from '../components/ChartTooltip';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StateFeedback';

const PIE_COLORS = ['#55C9E8', '#8174F2', '#EAB96C', '#36C99A', '#F47C88'];

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  const { user } = useAuth();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [overview, setOverview] = useState(null);
  const [eventsSeries, setEventsSeries] = useState([]);
  const [revenueSeries, setRevenueSeries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    try {
      const [ov, ev, rev] = await Promise.all([
        dashboardApi.overview(params),
        dashboardApi.events(params),
        dashboardApi.revenue(params),
      ]);
      setOverview(ov);
      setEventsSeries(ev.series || []);
      setRevenueSeries(rev.series || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load executive dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const formattedToday = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: 'long',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
    []
  );

  if (loading) return <LoadingSpinner label="Streaming executive intelligence from MongoDB..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadData} />;

  const kpis = overview?.kpis || {};
  const hasAnyData = (kpis.total_events || 0) > 0 || (kpis.total_orders || 0) > 0 || (kpis.total_users || 0) > 0;

  if (!hasAnyData) {
    return (
      <EmptyState
        title="No Clickstream Data Loaded Yet"
        description="Upload your e-commerce CSV datasets (users, products, orders, order_items, events, reviews) to populate live MongoDB analytics."
        action={
          <Link to="/datasets" className="btn-primary">
            Go to Dataset Management
          </Link>
        }
      />
    );
  }

  const latestEventTime = overview?.recent_activity?.[0]?.event_time;
  const formattedRevenue = `$${(kpis.revenue || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  const formattedAov = `$${(kpis.average_order_value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const recentColumns = [
    {
      key: 'event_time',
      label: 'Timestamp',
      render: (v) => (
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
          {v ? new Date(v).toLocaleString() : '—'}
        </span>
      ),
    },
    { key: 'user_id', label: 'User ID', render: (v) => <span className="font-mono text-xs font-semibold">{v}</span> },
    { key: 'event_type', label: 'Event', render: (v) => <StatusBadge value={v} /> },
    { key: 'product_id', label: 'Product ID', render: (v) => <span className="font-mono text-xs">{v}</span> },
    { key: 'traffic_source', label: 'Source' },
    { key: 'campaign', label: 'Campaign' },
    { key: 'session_id', label: 'Session ID', render: (v) => <span className="font-mono text-xs text-slate-500">{v}</span> },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Command Hero */}
      <section className="glass-panel relative overflow-hidden p-6 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-20 w-96 h-96 rounded-full blur-[110px] opacity-20 dark:opacity-28"
          style={{ background: 'radial-gradient(circle, #8174F2, #55C9E8 60%, transparent 80%)' }}
        />

        <div className="relative flex flex-col xl:flex-row xl:items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-cyan-300 border border-indigo-500/20 font-semibold">
                {getGreeting()}, {user?.full_name?.split(' ')[0] || 'Analyst'}
              </span>
              <span className="text-slate-500 dark:text-slate-400 font-medium">{formattedToday}</span>
              {latestEventTime && (
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                  <Clock className="w-3 h-3 text-emerald-500" />
                  Latest event: {new Date(latestEventTime).toLocaleString()}
                </span>
              )}
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Executive Intelligence Command Centre
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Live commercial metrics, funnel conversion efficiency, and customer cohort intelligence computed directly from MongoDB.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3 shrink-0">
            <div>
              <label className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400 mb-1.5">
                <Calendar className="w-3 h-3" /> Start Date
              </label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400 mb-1.5">
                <Calendar className="w-3 h-3" /> End Date
              </label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field" />
            </div>
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="btn-secondary"
              >
                Clear Dates
              </button>
            )}
            <button type="button" onClick={loadData} className="btn-primary">
              <RefreshCw className="w-4 h-4" /> Refresh KPIs
            </button>
          </div>
        </div>
      </section>

      {/* Asymmetric Bento Command Grid: 5-col Revenue Monument + 7-col Telemetry Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Hero Revenue Monument */}
        <div className="lg:col-span-5 glass-panel card-interactive relative overflow-hidden p-6 flex flex-col justify-between min-h-[296px]">
          <div className="absolute top-0 left-0 right-0 h-[2px] cs-kpi-accent-emerald" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -right-16 w-64 h-64 rounded-full blur-[90px] opacity-20"
            style={{ background: 'radial-gradient(circle, #36C99A, transparent 70%)' }}
          />

          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-600 dark:text-[#36C99A]">
                Total Revenue
              </p>
              <p className="font-display text-4xl sm:text-[42px] font-bold tracking-tight text-slate-900 dark:text-[#F4F6FA] mt-2 leading-none">
                <AnimatedCounter value={formattedRevenue} />
              </p>
              <p className="text-xs text-slate-500 dark:text-[#A2A9B8] mt-2">
                Cumulative order value across {(kpis.total_orders || 0).toLocaleString()} orders
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#36C99A]/12 text-[#36C99A] border border-[#36C99A]/20">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>

          <div className="relative h-28 my-3">
            {revenueSeries.length > 1 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueSeries}>
                  <defs>
                    <linearGradient id="monumentRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#36C99A" stopOpacity={0.34} />
                      <stop offset="95%" stopColor="#36C99A" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="revenue" stroke="#36C99A" strokeWidth={2.2} fill="url(#monumentRevGrad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center text-xs text-slate-500">Single-period revenue snapshot</div>
            )}
          </div>

          <div className="relative pt-3 border-t border-slate-200/70 dark:border-slate-800/80 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500">Average Order Value</span>
              <p className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {formattedAov}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Total Purchases</span>
              <p className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {(kpis.total_purchases || 0).toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        {/* Right 2x2 Telemetry Matrix */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <KpiCard
            title="Total Events"
            value={(kpis.total_events || 0).toLocaleString()}
            subtitle="Tracked clickstream actions"
            icon={Activity}
            accent="cyan"
            sparklineData={eventsSeries}
            sparklineKey="total_events"
          />
          <KpiCard
            title="Conversion Rate"
            value={`${kpis.overall_conversion_rate || 0}%`}
            subtitle="Distinct buyers / viewing users"
            icon={TrendingUp}
            accent="amber"
          />
          <KpiCard
            title="Active Customers"
            value={(kpis.active_customers || 0).toLocaleString()}
            subtitle="Distinct users in events"
            icon={UserCheck}
            accent="purple"
            sparklineData={eventsSeries}
            sparklineKey="active_users"
          />
          <KpiCard
            title="Total Orders"
            value={(kpis.total_orders || 0).toLocaleString()}
            subtitle="Order transactions stored"
            icon={ShoppingBag}
            accent="emerald"
          />
        </div>
      </div>

      {/* Slim Catalog & User Telemetry Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Users" value={(kpis.total_users || 0).toLocaleString()} subtitle="Registered & observed profiles" icon={Users} accent="indigo" />
        <KpiCard title="Total Products" value={(kpis.total_products || 0).toLocaleString()} subtitle="Catalog SKUs indexed" icon={Package} accent="purple" />
        <KpiCard title="Total Purchases" value={(kpis.total_purchases || 0).toLocaleString()} subtitle="Purchase events logged" icon={ShoppingCart} accent="cyan" sparklineData={eventsSeries} sparklineKey="purchase" />
        <KpiCard title="Average Order Value" value={formattedAov} subtitle="Mean spend per order" icon={CreditCard} accent="indigo" />
      </div>

      {/* Visualizations Bento: Revenue Trend (7 cols) + Event Donut (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <ChartCard
          glow
          className="lg:col-span-7"
          title="Revenue Trajectory"
          subtitle="Daily cumulative order revenue ($)"
          badge="Time Series"
        >
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries}>
                <defs>
                  <linearGradient id="execRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#36C99A" stopOpacity={0.34} />
                    <stop offset="95%" stopColor="#55C9E8" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#737D91" opacity={0.14} vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#737D91' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#737D91' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip valueFormatter={(v) => `$${Number(v).toLocaleString()}`} />} />
                <Area type="monotone" dataKey="revenue" name="Revenue ($)" stroke="#36C99A" strokeWidth={2.4} fill="url(#execRevGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          className="lg:col-span-5"
          title="Event Distribution"
          subtitle="Interaction share across funnel stages"
        >
          <div className="h-72 relative">
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-6">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Events</span>
              <span className="font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {(kpis.total_events || 0).toLocaleString()}
              </span>
            </div>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={overview.event_distribution || []}
                  dataKey="count"
                  nameKey="event_type"
                  cx="50%"
                  cy="46%"
                  innerRadius={64}
                  outerRadius={96}
                  paddingAngle={3}
                  stroke="none"
                >
                  {(overview.event_distribution || []).map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Bento Row: Activity Line + Purchase Bar + Segment Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard title="Customer Activity" subtitle="Active users &amp; sessions over time">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={eventsSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#64748B" opacity={0.14} vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="active_users" name="Active Users" stroke="#55C9E8" strokeWidth={2.3} dot={false} />
                <Line type="monotone" dataKey="sessions" name="Sessions" stroke="#8174F2" strokeWidth={2.3} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Purchase Performance" subtitle="Daily purchase event volume">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eventsSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#737D91" opacity={0.14} vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#737D91' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#737D91' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="purchase" name="Purchases" fill="#8174F2" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Segment Distribution" subtitle="Behavioral cohort breakdown">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview.segment_distribution || []} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#737D91" opacity={0.14} horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#737D91' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="segment" width={125} tick={{ fontSize: 11, fill: '#737D91' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="count" name="Customers" fill="#55C9E8" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Recent Activity */}
      <ChartCard title="Recent Clickstream Telemetry" subtitle="Latest interaction records persisted in MongoDB">
        <DataTable
          columns={recentColumns}
          rows={overview.recent_activity || []}
          searchPlaceholder="Filter recent events by user, product, or source..."
          pageSize={8}
        />
      </ChartCard>
    </div>
  );
}
