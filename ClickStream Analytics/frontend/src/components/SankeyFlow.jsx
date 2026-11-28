import React, { useState } from 'react';

const STAGE_COLORS = {
  view: '#55C9E8',
  wishlist: '#EAB96C',
  cart: '#8174F2',
  purchase: '#36C99A',
  exit: '#737D91',
};

export default function SankeyFlow({ links = [] }) {
  const [hovered, setHovered] = useState(null);

  if (!links || links.length === 0) {
    return (
      <div className="text-sm text-slate-500 dark:text-slate-400 py-10 text-center">
        No stage transitions available for the selected filters.
      </div>
    );
  }

  const sources = ['view', 'wishlist', 'cart', 'purchase'].filter((s) =>
    links.some((l) => l.source === s)
  );
  const targets = ['view', 'wishlist', 'cart', 'purchase', 'exit'].filter((t) =>
    links.some((l) => l.target === t)
  );

  const width = 720;
  const height = 320;
  const leftX = 122;
  const rightX = 562;
  const maxVal = Math.max(...links.map((l) => l.value), 1);

  const getY = (arr, item) => {
    const idx = arr.indexOf(item);
    const step = (height - 74) / Math.max(arr.length - 1, 1);
    return arr.length === 1 ? height / 2 : 44 + idx * step;
  };

  return (
    <div className="space-y-2.5">
      <div className="overflow-x-auto rounded-xl bg-slate-50/80 dark:bg-[#090C12]/90 border border-slate-200/80 dark:border-white/[0.06] p-3">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-72 min-w-[500px]">
          <text x={leftX} y={18} textAnchor="middle" className="fill-slate-400 text-[10px] font-semibold tracking-[0.16em]">
            ORIGIN STAGE
          </text>
          <text x={rightX} y={18} textAnchor="middle" className="fill-slate-400 text-[10px] font-semibold tracking-[0.16em]">
            NEXT INTERACTION
          </text>

          {links.slice(0, 14).map((link, idx) => {
            const y1 = getY(sources, link.source);
            const y2 = getY(targets, link.target);
            const strokeW = Math.max(2.5, (link.value / maxVal) * 22);
            const color = STAGE_COLORS[link.source] || '#6366F1';
            const isActive = hovered === idx;
            const cx1 = leftX + 160;
            const cx2 = rightX - 160;
            const d = `M ${leftX + 58} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${rightX - 58} ${y2}`;
            return (
              <g
                key={`${link.source}-${link.target}`}
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
                className="cursor-pointer"
              >
                <path
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth={strokeW}
                  strokeOpacity={hovered === null ? 0.36 : isActive ? 0.92 : 0.1}
                  strokeLinecap="round"
                  className={isActive ? 'cs-flow-line' : ''}
                  style={{ transition: 'stroke-opacity 160ms ease' }}
                />
              </g>
            );
          })}

          {sources.map((src) => {
            const y = getY(sources, src);
            return (
              <g key={`src-${src}`} transform={`translate(${leftX - 58}, ${y - 17})`}>
                <rect width="116" height="34" rx="10" fill={STAGE_COLORS[src] || '#6366F1'} />
                <text x="58" y="21" textAnchor="middle" fill="#FFFFFF" className="text-xs font-semibold capitalize">
                  {src}
                </text>
              </g>
            );
          })}

          {targets.map((tgt) => {
            const y = getY(targets, tgt);
            return (
              <g key={`tgt-${tgt}`} transform={`translate(${rightX - 58}, ${y - 17})`}>
                <rect width="116" height="34" rx="10" fill={STAGE_COLORS[tgt] || '#64748B'} />
                <text x="58" y="21" textAnchor="middle" fill="#FFFFFF" className="text-xs font-semibold capitalize">
                  {tgt}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="h-6 text-xs text-center text-slate-600 dark:text-slate-300">
        {hovered !== null && links[hovered] ? (
          <span>
            Transition <strong className="capitalize text-slate-900 dark:text-white">{links[hovered].source}</strong> →{' '}
            <strong className="capitalize text-slate-900 dark:text-white">{links[hovered].target}</strong>:{' '}
            <strong className="font-mono">{links[hovered].value.toLocaleString()}</strong> events ({links[hovered].percentage}%)
          </span>
        ) : (
          <span className="text-slate-400">Hover any flow ribbon to inspect transition volume and share.</span>
        )}
      </div>
    </div>
  );
}
