'use client';
import { dashboardCopy } from '@/lib/i18n';
import type { ProgressTrendPoint } from '@/lib/dashboard-progress';
import type { Lang } from '@/types/domain';

const WIDTH = 360;
const HEIGHT = 180;
const LEFT = 34;
const RIGHT = 12;
const TOP = 10;
const BOTTOM = 22;
const PLOT_WIDTH = WIDTH - LEFT - RIGHT;
const PLOT_HEIGHT = HEIGHT - TOP - BOTTOM;
const TICKS = [100, 75, 50, 25, 0] as const;

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

export function ScoreLineChart({
  points,
  lang,
}: {
  points: readonly ProgressTrendPoint[];
  lang: Lang;
}) {
  const c = dashboardCopy[lang];
  if (points.length === 0) {
    return <p className="py-6 text-slate-600">{c.empty}</p>;
  }
  const xFor = (index: number) =>
    points.length === 1 ? LEFT + PLOT_WIDTH / 2 : LEFT + (index * PLOT_WIDTH) / (points.length - 1);
  const yFor = (value: number) => TOP + (1 - clampPercent(value) / 100) * PLOT_HEIGHT;
  const coords = points.map((point, index) => ({
    point,
    x: xFor(index),
    y: yFor(point.accuracy),
  }));
  const linePoints = coords.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const baseline = (TOP + PLOT_HEIGHT).toFixed(2);
  const areaPath =
    coords.length > 1
      ? `M ${coords[0]?.x.toFixed(2)} ${baseline} ${coords
          .map(({ x, y }) => `L ${x.toFixed(2)} ${y.toFixed(2)}`)
          .join(' ')} L ${coords[coords.length - 1]?.x.toFixed(2)} ${baseline} Z`
      : null;
  return (
    <>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={c.scoreTrendTitle}
        className="h-auto w-full"
      >
        {TICKS.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line
                x1={LEFT}
                x2={WIDTH - RIGHT}
                y1={y}
                y2={y}
                stroke="var(--study-line)"
                strokeWidth={1}
              />
              <text
                x={LEFT - 6}
                y={y + 3}
                textAnchor="end"
                fill="currentColor"
                className="text-[10px] text-slate-600"
              >
                {`${tick}%`}
              </text>
            </g>
          );
        })}
        {areaPath && <path d={areaPath} fill="#2563eb" fillOpacity={0.12} />}
        <polyline fill="none" stroke="#2563eb" strokeWidth={2.5} points={linePoints} />
        {coords.map(({ point, x, y }, index) => (
          <g key={point.id}>
            <circle cx={x} cy={y} r={3.5} fill="#2563eb" stroke="var(--study-card)" strokeWidth={1.5} />
            <text
              x={x}
              y={HEIGHT - 4}
              textAnchor="middle"
              fill="currentColor"
              className="text-[10px] text-slate-600"
            >
              {`T${index + 1}`}
            </text>
          </g>
        ))}
      </svg>
      <ol className="sr-only">
        {points.map((point, index) => {
          const title = lang === 'hi' ? point.titleHi : point.titleEn;
          return <li key={point.id}>{`T${index + 1}: ${point.accuracy}% — ${title}`}</li>;
        })}
      </ol>
    </>
  );
}
