import { ExerciseHistoryPoint } from '../types';

interface Props {
  history: ExerciseHistoryPoint[];
  title?: string;
}

interface DayPoint {
  date: string;
  maxBpm: number;
  hasFail: boolean;
}

/** 将历史记录按日期聚合为当日最高 BPM */
export function aggregateByDay(history: ExerciseHistoryPoint[]): DayPoint[] {
  const map = new Map<string, DayPoint>();
  for (const h of history) {
    const cur = map.get(h.date);
    if (!cur) {
      map.set(h.date, { date: h.date, maxBpm: h.bpm, hasFail: !h.clean });
    } else {
      cur.maxBpm = Math.max(cur.maxBpm, h.bpm);
      if (!h.clean) cur.hasFail = true;
    }
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

const W = 640;
const H = 240;
const PAD = { left: 48, right: 24, top: 22, bottom: 36 };

/** BPM 曲线：x = 日期，y = 当日最高 BPM */
export default function BPMChart({ history, title }: Props) {
  const points = aggregateByDay(history);
  if (points.length === 0) {
    return (
      <div className="bpm-chart empty">
        <p className="muted">还没有练习记录。在练习页记录「干净」或「未通过」后，这里会生成 BPM 曲线。</p>
      </div>
    );
  }

  const bpms = points.map((p) => p.maxBpm);
  let lo = Math.min(...bpms);
  let hi = Math.max(...bpms);
  if (hi - lo < 10) {
    const mid = Math.round((hi + lo) / 2);
    lo = Math.max(0, mid - 5);
    hi = mid + 5;
  } else {
    lo = lo - 2;
    hi = hi + 2;
  }
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const xOf = (i: number): number =>
    points.length === 1 ? PAD.left + innerW / 2 : PAD.left + (i / (points.length - 1)) * innerW;
  const yOf = (bpm: number): number => PAD.top + innerH * (1 - (bpm - lo) / (hi - lo));

  const poly = points.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.maxBpm).toFixed(1)}`).join(' ');
  const ticks = [lo, (lo + hi) / 2, hi];
  const labelIdx = new Set<number>([0, points.length - 1]);
  if (points.length >= 5) labelIdx.add(Math.floor((points.length - 1) / 2));

  return (
    <div className="bpm-chart">
      {title && <div className="bpm-chart-title">{title}</div>}
      <svg viewBox={`0 0 ${W} ${H}`} className="bpm-svg" role="img" aria-label={title ? `${title} BPM 曲线` : 'BPM 曲线'}>
        {ticks.map((t, i) => {
          const y = yOf(t);
          return (
            <g key={i}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} className="bpm-grid" />
              <text x={PAD.left - 8} y={y + 4} textAnchor="end" className="bpm-axis">
                {Math.round(t)}
              </text>
            </g>
          );
        })}

        {points.length > 1 && <polyline points={poly} className="bpm-line" fill="none" />}

        {points.map((p, i) => (
          <g key={p.date}>
            <circle
              cx={xOf(i)}
              cy={yOf(p.maxBpm)}
              r={4.5}
              className={`bpm-dot${p.hasFail ? ' has-fail' : ''}`}
            />
            <text x={xOf(i)} y={yOf(p.maxBpm) - 10} textAnchor="middle" className="bpm-val">
              {p.maxBpm}
            </text>
            {labelIdx.has(i) && (
              <text x={xOf(i)} y={H - 12} textAnchor="middle" className="bpm-axis">
                {p.date.slice(5)}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}