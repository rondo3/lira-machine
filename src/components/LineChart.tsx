// 時間の流れを見せる、軽い折れ線グラフ(1つの縦軸)。
// なぞる・タップすると、その月の値が出る。

import { useRef, useState } from 'react';

export interface Series {
  name: string;
  color: string;
  values: number[];
  dashed?: boolean;
}

interface Props {
  series: Series[];
  /** 各点の見出し(ツールチップ用) */
  labels: string[];
  /** 横軸に目盛りを出す点の番号と文字 */
  ticks: { i: number; label: string }[];
  format: (v: number) => string;
  /** 縦軸の目盛りの文字 */
  axisFormat: (v: number) => string;
  ariaLabel: string;
}

const W = 340;
const H = 210;
const PAD = { l: 44, r: 10, t: 12, b: 26 };

function niceStep(max: number) {
  const raw = max / 4;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw) return m * p;
  return 10 * p;
}

export function LineChart({ series, labels, ticks, format, axisFormat, ariaLabel }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const n = labels.length;
  const maxV = Math.max(1, ...series.flatMap((s) => s.values));
  const step = niceStep(maxV);
  const top = Math.ceil(maxV / step) * step;
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (n <= 1 ? 0 : (i / (n - 1)) * iw);
  const y = (v: number) => PAD.t + ih - (v / top) * ih;
  const grid = [];
  for (let v = 0; v <= top + 1e-9; v += step) grid.push(v);

  const onMove = (clientX: number) => {
    const svg = ref.current;
    if (!svg || n === 0) return;
    const r = svg.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    const i = Math.round(((px - PAD.l) / iw) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };

  const hx = hover != null ? x(hover) : 0;
  const tipLeft = hover != null ? Math.min(Math.max((hx / W) * 100, 22), 78) : 0;

  return (
    <div className="chart">
      <div className="legend">
        {series.map((s) => (
          <span key={s.name}>
            <i style={s.dashed ? { borderTop: `3px dashed ${s.color}`, height: 0 } : { background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
      <div className="chart-plot">
        <svg
          ref={ref}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={ariaLabel}
          onPointerMove={(e) => onMove(e.clientX)}
          onPointerDown={(e) => onMove(e.clientX)}
          onPointerLeave={() => setHover(null)}
        >
          {grid.map((v) => (
            <g key={v}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="#e5dfd2" strokeWidth={1} />
              <text x={PAD.l - 6} y={y(v) + 4} textAnchor="end" className="axis">
                {axisFormat(v)}
              </text>
            </g>
          ))}
          {ticks.map((t) => (
            <text key={t.i} x={x(t.i)} y={H - 8} textAnchor="middle" className="axis">
              {t.label}
            </text>
          ))}
          {series.map((s) => (
            <polyline
              key={s.name}
              points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={s.dashed ? '5 4' : undefined}
            />
          ))}
          {hover != null && (
            <g>
              <line x1={hx} x2={hx} y1={PAD.t} y2={PAD.t + ih} stroke="#9aa0ab" strokeWidth={1} />
              {series.map((s) => (
                <circle key={s.name} cx={hx} cy={y(s.values[hover])} r={4.5} fill={s.color} stroke="#fff" strokeWidth={2} />
              ))}
            </g>
          )}
          {/* なぞりやすいように、透明な面を上にかぶせる */}
          <rect x={PAD.l} y={PAD.t} width={iw} height={ih} fill="transparent" />
        </svg>
        {hover != null && (
          <div className="tooltip" style={{ left: `${tipLeft}%` }}>
            <div className="tip-head">{labels[hover]}</div>
            {series.map((s) => (
              <div key={s.name} className="tip-row">
                <i style={{ background: s.color }} />
                <span>{s.name}</span>
                <strong>{format(s.values[hover])}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
