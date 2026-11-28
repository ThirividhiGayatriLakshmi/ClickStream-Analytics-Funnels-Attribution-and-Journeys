import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  GitBranch,
  Heart,
  MapPin,
  Search,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  User,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { journeysApi } from '../services/api';
import PageHeader from '../components/PageHeader';
import KpiCard from '../components/KpiCard';
import ChartCard from '../components/ChartCard';
import SankeyFlow from '../components/SankeyFlow';
import StatusBadge from '../components/StatusBadge';
import ChartTooltip from '../components/ChartTooltip';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StateFeedback';

const EVENT_ICON = {
  view: { icon: Eye, cls: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30' },
  wishlist: { icon: Heart, cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  cart: { icon: ShoppingCart, cls: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30' },
  purchase: { icon: CheckCircle2, cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35' },
};

export default function Journeys() {
  const [userIdInput, setUserIdInput] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [eventType, setEventType] = useState('all');
  const [purchaseStatus, setPurchaseStatus] = useState('all');

  const [topPathsData, setTopPathsData] = useState(null);
  const [transitionsData, setTransitionsData] = useState(null);
  const [userJourney, setUserJourney] = useState(null);
  const [collapsedSessions, setCollapsedSessions] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadingUser, setLoadingUser] = useState(false);
  const [error, setError] = useState('');

  const buildFilterParams = useCallback(() => {
    const params = {};
    if (startDate) params.start_date = startDate;
    if (endDate) params.end_date = endDate;
    if (eventType !== 'all') params.event_type = eventType;
    if (purchaseStatus === 'purchased') params.purchased_only = true;
    if (purchaseStatus === 'not_purchased') params.purchased_only = false;
    return params;
  }, [startDate, endDate, eventType, purchaseStatus]);

  const loadAggregateJourneys = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = buildFilterParams();
    try {
      const [pathsRes, transRes] = await Promise.all([
        journeysApi.topPaths(params),
        journeysApi.transitions(params),
      ]);
      setTopPathsData(pathsRes);
      setTransitionsData(transRes);
      if (!userIdInput && pathsRes.sample_users?.length > 0) {
        const firstUser = pathsRes.sample_users[0];
        setUserIdInput(firstUser);
        const uRes = await journeysApi.byUser(firstUser, params);
        setUserJourney(uRes);
        setCollapsedSessions({});
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load customer journey data.');
    } finally {
      setLoading(false);
    }
  }, [buildFilterParams, userIdInput]);

  useEffect(() => {
    loadAggregateJourneys();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate, eventType, purchaseStatus]);

  const lookupUser = async (targetUserId) => {
    const uid = (targetUserId ?? userIdInput).trim();
    if (!uid) return;
    setUserIdInput(uid);
    setLoadingUser(true);
    setError('');
    try {
      const res = await journeysApi.byUser(uid, buildFilterParams());
      setUserJourney(res);
      setCollapsedSessions({});
    } catch (err) {
      setError(err.response?.data?.detail || `Failed to inspect journey for user ${uid}.`);
    } finally {
      setLoadingUser(false);
    }
  };

  const toggleSession = (sessionId) => {
    setCollapsedSessions((prev) => ({ ...prev, [sessionId]: !prev[sessionId] }));
  };

  if (loading) return <LoadingSpinner label="Reconstructing chronological customer journeys..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadAggregateJourneys} />;
  if (!topPathsData || topPathsData.total_sessions === 0) {
    return (
      <EmptyState
        title="No Customer Journeys Available"
        description="Upload events.csv or adjust your filters."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Interactive Data Story"
        title="Customer Journey Explorer"
        description="Trace chronological session sequences, product interactions, purchase milestones, and transition topology."
      />

      {/* Search & Filter Control Deck */}
      <div className="card-surface p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="md:col-span-2">
            <label className="block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
              Search Customer by User ID
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={userIdInput}
                  onChange={(e) => setUserIdInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && lookupUser()}
                  placeholder="Enter user_id..."
                  className="input-field pl-9 font-mono"
                />
              </div>
              <button type="button" onClick={() => lookupUser()} className="btn-primary">
                Inspect
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
              Event Type
            </label>
            <select value={eventType} onChange={(e) => setEventType(e.target.value)} className="input-field">
              <option value="all">All Event Types</option>
              <option value="view">View</option>
              <option value="wishlist">Wishlist</option>
              <option value="cart">Cart</option>
              <option value="purchase">Purchase</option>
            </select>
          </div>

          <div>
            <label className="block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
              Purchase Status
            </label>
            <select value={purchaseStatus} onChange={(e) => setPurchaseStatus(e.target.value)} className="input-field">
              <option value="all">All Journeys</option>
              <option value="purchased">Purchased Only</option>
              <option value="not_purchased">Non-Purchased Only</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                From
              </label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                To
              </label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field" />
            </div>
          </div>
        </div>

        {topPathsData.sample_users?.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs pt-1">
            <span className="text-slate-500 mr-1 font-medium">Quick inspect user:</span>
            {topPathsData.sample_users.slice(0, 8).map((uid) => (
              <button
                key={uid}
                type="button"
                onClick={() => lookupUser(uid)}
                className={`px-2.5 py-1 rounded-lg border font-mono text-xs transition-colors ${
                  userIdInput === uid
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                }`}
              >
                {uid}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard title="Sessions Analyzed" value={topPathsData.total_sessions.toLocaleString()} subtitle="Chronological session groups" icon={GitBranch} accent="indigo" />
        <KpiCard title="Converting Sessions" value={topPathsData.converting_sessions.toLocaleString()} subtitle="Sessions ending with purchase" icon={CheckCircle2} accent="emerald" />
        <KpiCard title="Avg Events Before Purchase" value={topPathsData.avg_events_before_purchase} subtitle="Pre-purchase steps in converting sessions" icon={TrendingUp} accent="cyan" />
      </div>

      {/* Sankey Flow + Top Navigation Paths */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard glow title="Event Transition Flow" subtitle="Interactive stage-to-stage Sankey ribbons" badge="Flow">
          <SankeyFlow links={transitionsData?.links || []} />
        </ChartCard>

        <ChartCard title="Most Frequent Navigation Paths" subtitle="Compressed session sequences by volume">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topPathsData.top_paths.slice(0, 8)} layout="vertical" margin={{ left: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#64748B" opacity={0.14} horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="path" width={185} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="session_count" name="Sessions" fill="#8174F2" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Customer Identity & Chronological Timeline */}
      <div className="card-surface p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-400 text-white flex items-center justify-center shrink-0 shadow-md">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {userJourney?.user_profile?.name || 'Customer'}{' '}
                  <span className="font-mono text-sm text-indigo-500 dark:text-cyan-400">
                    ({userJourney?.user_id || userIdInput})
                  </span>
                </h3>
                {userJourney?.has_purchased && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/25">
                    <Sparkles className="w-3 h-3" /> Purchase Milestone Reached
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-1">
                <span>
                  {userJourney
                    ? `${userJourney.total_events} event(s) across ${userJourney.sessions_count} session(s)`
                    : 'Select or search a User ID'}
                </span>
                {userJourney?.user_profile?.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {userJourney.user_profile.location}
                  </span>
                )}
                {userJourney?.orders?.length > 0 && (
                  <span className="font-mono text-emerald-500 font-semibold">
                    {userJourney.orders.length} order(s)
                  </span>
                )}
              </div>
            </div>
          </div>

          {userJourney && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(userJourney.stage_counts || {}).map(([k, v]) => (
                <span
                  key={k}
                  className="text-xs px-3 py-1 rounded-full bg-slate-100 dark:bg-[#090C12]/90 border border-slate-200 dark:border-white/[0.08] font-medium"
                >
                  <span className="capitalize">{k}:</span> <strong className="font-mono">{v}</strong>
                </span>
              ))}
            </div>
          )}
        </div>

        {loadingUser ? (
          <LoadingSpinner label="Loading user timeline..." />
        ) : userJourney?.sessions?.length ? (
          <div className="space-y-4">
            {userJourney.sessions.map((sess) => {
              const isCollapsed = Boolean(collapsedSessions[sess.session_id]);
              return (
                <div
                  key={sess.session_id}
                  className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-slate-50/60 dark:bg-[#090C12]/80 overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => toggleSession(sess.session_id)}
                    className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-slate-100/70 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 text-xs">
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                          isCollapsed ? '-rotate-90' : ''
                        }`}
                      />
                      <span className="px-2.5 py-1 rounded-lg bg-slate-200/80 dark:bg-slate-800 font-mono font-semibold">
                        Session {sess.session_id}
                      </span>
                      <span className="text-slate-500">{sess.event_count} events</span>
                      {sess.converted && <StatusBadge value="purchase" />}
                    </div>
                    <span className="text-xs font-mono text-indigo-500 dark:text-cyan-400">{sess.path}</span>
                  </button>

                  {!isCollapsed && (
                    <div className="px-5 pb-5 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
                      <div className="relative pl-6 space-y-3.5 before:absolute before:left-[13px] before:top-2 before:bottom-2 before:w-0.5 before:bg-gradient-to-b before:from-cyan-400/50 before:via-indigo-500/40 before:to-emerald-500/50">
                        {sess.events.map((ev) => {
                          const iconCfg = EVENT_ICON[ev.event_type] || EVENT_ICON.view;
                          const EvIcon = iconCfg.icon;
                          const isPurchase = ev.event_type === 'purchase';
                          return (
                            <div key={ev.event_id} className="relative flex flex-wrap items-center justify-between gap-3">
                              <span
                                className={`absolute -left-6 w-7 h-7 rounded-full border flex items-center justify-center shadow-sm ${iconCfg.cls}`}
                              >
                                <EvIcon className="w-3.5 h-3.5" />
                              </span>

                              <div
                                className={`flex-1 flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2.5 border transition-colors ${
                                  isPurchase
                                    ? 'bg-emerald-500/10 border-emerald-500/35'
                                    : 'bg-white dark:bg-[#111C2E] border-slate-200/80 dark:border-slate-800'
                                }`}
                              >
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <StatusBadge value={ev.event_type} />
                                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                                    {ev.product_name}
                                  </span>
                                  <span className="text-[11px] text-slate-500">({ev.category})</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/80 font-medium">
                                    {ev.traffic_source} / {ev.campaign}
                                  </span>
                                  <span className="inline-flex items-center gap-1 font-mono">
                                    <Clock className="w-3 h-3" /> {new Date(ev.event_time).toLocaleString()}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No matching events found for this customer and filter combination.</p>
        )}
      </div>
    </div>
  );
}
