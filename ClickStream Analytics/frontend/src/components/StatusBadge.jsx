import React from 'react';

const STYLE_MAP = {
  view: 'bg-[#55C9E8]/10 text-cyan-700 dark:text-[#55C9E8] border-[#55C9E8]/20',
  wishlist: 'bg-[#EAB96C]/10 text-amber-700 dark:text-[#EAB96C] border-[#EAB96C]/20',
  cart: 'bg-[#8174F2]/10 text-indigo-700 dark:text-[#8174F2] border-[#8174F2]/20',
  purchase: 'bg-[#36C99A]/10 text-emerald-700 dark:text-[#36C99A] border-[#36C99A]/20',
  high: 'bg-[#F47C88]/10 text-rose-700 dark:text-[#F47C88] border-[#F47C88]/20',
  medium: 'bg-[#EAB96C]/10 text-amber-700 dark:text-[#EAB96C] border-[#EAB96C]/20',
  low: 'bg-slate-500/10 text-slate-700 dark:text-[#A2A9B8] border-slate-500/20',
  admin: 'bg-[#8174F2]/10 text-purple-700 dark:text-[#D9E2F2] border-[#8174F2]/25',
  analyst: 'bg-[#55C9E8]/10 text-cyan-700 dark:text-[#55C9E8] border-[#55C9E8]/20',
  'High Value Customer': 'bg-[#36C99A]/10 text-emerald-700 dark:text-[#36C99A] border-[#36C99A]/20',
  'Potential Customer': 'bg-[#8174F2]/10 text-indigo-700 dark:text-[#8174F2] border-[#8174F2]/20',
  Browser: 'bg-[#55C9E8]/10 text-cyan-700 dark:text-[#55C9E8] border-[#55C9E8]/20',
  'Low Engagement': 'bg-slate-500/10 text-slate-700 dark:text-[#A2A9B8] border-slate-500/20',
};

export default function StatusBadge({ value }) {
  const cls =
    STYLE_MAP[value] ||
    'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${cls}`}
    >
      {String(value || '')}
    </span>
  );
}
