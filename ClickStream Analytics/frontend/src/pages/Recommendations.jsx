import React, { useCallback, useEffect, useState } from 'react';
import { Flame, Lightbulb, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
import { recommendationsApi } from '../services/api';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StateFeedback';

export default function Recommendations() {
  const [data, setData] = useState(null);
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await recommendationsApi.list();
      setData(res);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to generate recommendations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  if (loading) return <LoadingSpinner label="Synthesizing executive recommendations from MongoDB..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadRecommendations} />;

  const items = data?.recommendations || [];
  if (items.length === 0) {
    return (
      <EmptyState
        title="No Recommendations Generated"
        description="Upload clickstream datasets to MongoDB to derive evidence-backed business recommendations."
      />
    );
  }

  const highCount = items.filter((r) => r.priority === 'high').length;
  const medCount = items.filter((r) => r.priority === 'medium').length;
  const visible = priorityFilter === 'all' ? items : items.filter((r) => r.priority === priorityFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Business Intelligence"
        title="Executive Recommendations"
        description="Evidence-backed optimization actions computed directly from observed funnel bottlenecks, segment distributions, and campaign conversion metrics."
        actions={
          <button type="button" onClick={loadRecommendations} className="btn-secondary">
            <RefreshCw className="w-4 h-4" /> Recalculate from MongoDB
          </button>
        }
      />

      {/* Priority Filter Bar */}
      <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `All Insights (${items.length})` },
            { id: 'high', label: `High Impact (${highCount})` },
            { id: 'medium', label: `Medium Impact (${medCount})` },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPriorityFilter(p.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                priorityFilter === p.id
                  ? 'bg-[#8174F2] text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-[#090C12]/85 text-slate-600 dark:text-[#A2A9B8] hover:bg-slate-200 dark:hover:bg-white/[0.06]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {data?.generated_at && (
          <span className="text-xs font-mono text-slate-500">
            Computed: {new Date(data.generated_at).toLocaleString()}
          </span>
        )}
      </div>

      {/* Advisory Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {visible.map((rec) => {
          const isHigh = rec.priority === 'high';
          return (
            <div
              key={rec.recommendation_id}
              className="card-surface card-interactive p-6 space-y-4 flex flex-col justify-between relative overflow-hidden"
            >
              <div
                className={`absolute top-0 left-0 right-0 h-[2px] ${
                  isHigh ? 'bg-gradient-to-r from-[#F47C88] to-[#EAB96C]' : 'bg-gradient-to-r from-[#EAB96C] to-[#55C9E8]'
                }`}
              />

              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#8174F2]/10 text-indigo-600 dark:text-[#55C9E8] text-xs font-semibold border border-[#8174F2]/20">
                    <Lightbulb className="w-3.5 h-3.5" />
                    {rec.category}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#737D91]">
                      {isHigh ? <Flame className="w-3.5 h-3.5 text-[#F47C88]" /> : <TrendingUp className="w-3.5 h-3.5 text-[#EAB96C]" />}
                      {isHigh ? 'High Priority' : 'Medium Priority'}
                    </span>
                    <StatusBadge value={rec.priority} />
                  </div>
                </div>

                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-[#F4F6FA] leading-snug">
                  {rec.title}
                </h3>

                <p className="text-sm text-slate-600 dark:text-[#A2A9B8] leading-relaxed">
                  <strong className="text-slate-900 dark:text-[#F4F6FA]">Observed Evidence:</strong> {rec.finding}
                </p>

                <div className="rounded-xl bg-slate-50 dark:bg-[#090C12]/90 border border-slate-200/80 dark:border-white/[0.06] p-4 space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-500 dark:text-[#55C9E8]">
                    <Sparkles className="w-3.5 h-3.5" /> Recommended Action
                  </p>
                  <p className="text-sm text-slate-700 dark:text-[#F4F6FA] leading-relaxed">{rec.action}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-200/80 dark:border-white/[0.06]">
                {Object.entries(rec.supporting_metrics || {}).map(([k, v]) => (
                  <span
                    key={k}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#090C12]/90 text-slate-600 dark:text-[#A2A9B8] border border-slate-200/70 dark:border-white/[0.06]"
                  >
                    {k.replace(/_/g, ' ')}: <strong className="font-mono text-slate-900 dark:text-white">{String(v)}</strong>
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
