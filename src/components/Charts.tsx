import { useState } from 'react';
import { CategoryAnalytics, SeverityStat, TrendPoint } from '../types/opsrecall';

export function IncidentTrendChart({ data }: { data: TrendPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-400">
        No trend data available.
      </div>
    );
  }

  const width = 640;
  const height = 220;
  const padLeft = 34;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 30;
  const innerWidth = width - padLeft - padRight;
  const innerHeight = height - padTop - padBottom;

  const maxVal = Math.max(
    4,
    ...data.map((d) => Math.max(d.opened, d.resolved))
  );

  const getX = (idx: number) =>
    data.length === 1
      ? padLeft + innerWidth / 2
      : padLeft + (idx / (data.length - 1)) * innerWidth;

  const getY = (val: number) =>
    padTop + innerHeight - (val / maxVal) * innerHeight;

  const openedPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.opened)}`)
    .join(' ');

  const resolvedPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.resolved)}`)
    .join(' ');

  const openedArea = `${openedPath} L ${getX(data.length - 1)} ${
    padTop + innerHeight
  } L ${getX(0)} ${padTop + innerHeight} Z`;

  const yTicks = [0, Math.round(maxVal / 2), maxVal];
  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-5 text-slate-300">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-0.5 bg-cyan-400 inline-block" aria-hidden="true" />
            <span>Opened</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-0.5 bg-blue-500 inline-block" aria-hidden="true" />
            <span>Resolved</span>
          </span>
        </div>
        <div className="font-mono tabular-nums text-slate-400 min-h-[1rem]">
          {activePoint ? (
            <span>
              {activePoint.label}: {activePoint.opened} opened · {activePoint.resolved} resolved · avg {activePoint.avgMinutes}m
            </span>
          ) : (
            <span>Hover data points to inspect daily counts</span>
          )}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-56 min-w-[440px]"
          role="img"
          aria-label="Incident opened and resolved trend chart"
        >
          <defs>
            <linearGradient id="openedAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#1e293b"
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          <path d={openedArea} fill="url(#openedAreaGrad)" />
          <path
            d={openedPath}
            fill="none"
            stroke="#22d3ee"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d={resolvedPath}
            fill="none"
            stroke="#3b82f6"
            strokeWidth="2"
            strokeDasharray="4 3"
            strokeLinejoin="round"
          />

          {data.map((d, i) => {
            const cx = getX(i);
            const cyOpen = getY(d.opened);
            const cyRes = getY(d.resolved);
            const isHovered = hoveredIdx === i;

            return (
              <g
                key={d.label}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {isHovered && (
                  <line
                    x1={cx}
                    y1={padTop}
                    x2={cx}
                    y2={padTop + innerHeight}
                    stroke="#334155"
                    strokeWidth="1"
                  />
                )}
                <circle
                  cx={cx}
                  cy={cyOpen}
                  r={isHovered ? 5 : 3.5}
                  fill="#070d19"
                  stroke="#22d3ee"
                  strokeWidth="2"
                />
                <circle
                  cx={cx}
                  cy={cyRes}
                  r={isHovered ? 4.5 : 3}
                  fill="#070d19"
                  stroke="#3b82f6"
                  strokeWidth="2"
                />
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-slate-400 text-[10px] font-mono"
                >
                  {d.label}
                </text>
                <rect
                  x={cx - 24}
                  y={padTop}
                  width="48"
                  height={innerHeight + 10}
                  fill="transparent"
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function SeverityDistributionChart({ stats }: { stats: SeverityStat[] }) {
  const colorMap: Record<SeverityStat['severity'], string> = {
    critical: 'bg-rose-500',
    high: 'bg-amber-500',
    medium: 'bg-cyan-500',
    low: 'bg-slate-500',
  };

  return (
    <div className="space-y-4">
      <div className="w-full h-2.5 bg-slate-900 rounded-sm overflow-hidden flex">
        {stats.map((item) =>
          item.percentage > 0 ? (
            <div
              key={item.severity}
              className={`${colorMap[item.severity]} h-full transition-all duration-200`}
              style={{ width: `${item.percentage}%` }}
              title={`${item.label}: ${item.count} (${item.percentage}%)`}
            />
          ) : null
        )}
      </div>

      <div className="divide-y divide-slate-800/60">
        {stats.map((item) => (
          <div
            key={item.severity}
            className="py-2.5 flex items-center justify-between text-sm"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`w-2.5 h-2.5 rounded-xs shrink-0 ${colorMap[item.severity]}`}
                aria-hidden="true"
              />
              <span className="text-slate-200">{item.label}</span>
            </div>
            <div className="font-mono tabular-nums text-xs text-slate-400">
              <span className="text-slate-100 font-medium">{item.count}</span>
              <span className="mx-1.5">·</span>
              <span>{item.percentage}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CategoryFrequencyChart({ items }: { items: CategoryAnalytics[] }) {
  const maxTotal = Math.max(1, ...items.map((i) => i.total));

  return (
    <div className="space-y-3.5">
      {items.map((item) => {
        const widthPct = Math.round((item.total / maxTotal) * 100);
        return (
          <div key={item.category} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200">{item.category}</span>
              <span className="font-mono tabular-nums text-slate-400">
                {item.total} total · {item.resolutionRate}% resolved
                {item.avgMinutes > 0 ? ` · ${item.avgMinutes}m avg` : ''}
              </span>
            </div>
            <div className="w-full h-2 bg-slate-900 rounded-sm overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-600 to-cyan-400 rounded-sm transition-all duration-200"
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
