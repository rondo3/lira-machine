// 育つ木のイラスト(オリジナル)。紺の鉢に顔があり、鉢から木が育つ。
// 育ち方は「経過月数」だけで決まる。レートや金額では変わらない。
// 実(金色)は木がくれるスワップのイメージ。数は月数で決まる(金額では増えない)。

import { treeStage } from '../domain';

export type TreeMood = 'calm' | 'happy' | 'sleep';

interface Props {
  /** 10年(120ヶ月)基準の育ち具合。growthMonth() で、設定の年数から換算した値を渡す */
  monthNo: number;
  mood: TreeMood;
}

const BASE_Y = 230; // 鉢の土の高さ
const CX = 150;

const C = {
  navy: '#1B2230',
  gold: '#E2A72E',
  goldDark: '#B8862A',
  red: '#B8303A',
  beige: '#F6F3EC',
  soil: '#6B4A33',
  trunk: '#8A5A3B',
  trunkDark: '#6E4529',
  leafBack: '#4E8F45',
  leaf: '#6BAF5B',
  leafLight: '#8CC97A',
};

function Sprout({ monthNo }: { monthNo: number }) {
  const h = 22 + 8 * monthNo;
  const top = BASE_Y - h;
  return (
    <g>
      <path d={`M${CX} ${BASE_Y} Q${CX - 4} ${BASE_Y - h / 2} ${CX} ${top}`} stroke={C.leafBack} strokeWidth={4} fill="none" strokeLinecap="round" />
      <ellipse cx={CX - 12} cy={top} rx={12} ry={6} fill={C.leaf} stroke={C.leafBack} transform={`rotate(-25 ${CX - 12} ${top})`} />
      <ellipse cx={CX + 12} cy={top} rx={12} ry={6} fill={C.leafLight} stroke={C.leafBack} transform={`rotate(25 ${CX + 12} ${top})`} />
    </g>
  );
}

function Seedling({ monthNo }: { monthNo: number }) {
  const h = 46 + 6 * (monthNo - 3);
  const top = BASE_Y - h;
  const pairs = 2 + Math.floor((monthNo - 3) / 3);
  const leaves = [];
  for (let i = 0; i < pairs; i++) {
    const y = BASE_Y - h * (0.35 + (0.6 * i) / Math.max(1, pairs - 1));
    const left = i % 2 === 0;
    leaves.push(
      <ellipse
        key={i}
        cx={left ? CX - 12 : CX + 12}
        cy={y}
        rx={13}
        ry={6}
        fill={i % 2 ? C.leafLight : C.leaf}
        stroke={C.leafBack}
        transform={`rotate(${left ? -20 : 20} ${left ? CX - 12 : CX + 12} ${y})`}
      />,
    );
  }
  return (
    <g>
      <path d={`M${CX} ${BASE_Y} Q${CX + 5} ${BASE_Y - h / 2} ${CX} ${top}`} stroke={C.trunk} strokeWidth={5} fill="none" strokeLinecap="round" />
      {leaves}
      <ellipse cx={CX} cy={top - 6} rx={9} ry={13} fill={C.leaf} stroke={C.leafBack} />
    </g>
  );
}

const CANOPY: [number, number, number][] = [
  [-0.62, 0.22, 0.68],
  [0.62, 0.22, 0.68],
  [0, 0, 1],
  [-0.38, -0.48, 0.66],
  [0.38, -0.48, 0.66],
  [0, -0.72, 0.55],
];

function BigTree({ monthNo }: { monthNo: number }) {
  const t = Math.max(0, Math.min(1, (monthNo - 12) / 108));
  const H = 44 + 56 * t;
  const W = 10 + 16 * t;
  const R = 34 + 38 * t;
  const cy = BASE_Y - H - R * 0.3;
  const complete = monthNo >= 120;
  const fruitCount = complete ? 30 : Math.min(26, Math.max(1, Math.floor((monthNo - 8) / 4)));

  const fruits = [];
  for (let i = 0; i < fruitCount; i++) {
    const a = i * 2.39996;
    const r = R * 0.95 * Math.sqrt((i + 0.6) / fruitCount);
    const fx = CX + Math.cos(a) * r;
    const fy = cy - R * 0.15 + Math.sin(a) * r * 0.85;
    fruits.push(
      <g key={i}>
        <circle cx={fx} cy={fy} r={4.8} fill={C.gold} stroke={C.goldDark} strokeWidth={1} />
        <circle cx={fx - 1.5} cy={fy - 1.6} r={1.3} fill="#fff" opacity={0.7} />
      </g>,
    );
  }

  return (
    <g>
      {/* 幹と枝 */}
      <path
        d={`M${CX - W / 2} ${BASE_Y} C${CX - W / 2} ${BASE_Y - H * 0.5} ${CX - W * 0.3} ${BASE_Y - H * 0.8} ${CX - W * 0.25} ${cy}
            L${CX + W * 0.25} ${cy} C${CX + W * 0.3} ${BASE_Y - H * 0.8} ${CX + W / 2} ${BASE_Y - H * 0.5} ${CX + W / 2} ${BASE_Y} Z`}
        fill={C.trunk}
        stroke={C.trunkDark}
        strokeWidth={1.2}
      />
      <path d={`M${CX - W * 0.2} ${BASE_Y - H * 0.7} Q${CX - R * 0.4} ${BASE_Y - H * 0.85} ${CX - R * 0.55} ${cy + R * 0.1}`} stroke={C.trunk} strokeWidth={3 + 3 * t} fill="none" strokeLinecap="round" />
      <path d={`M${CX + W * 0.2} ${BASE_Y - H * 0.75} Q${CX + R * 0.4} ${BASE_Y - H * 0.9} ${CX + R * 0.55} ${cy + R * 0.05}`} stroke={C.trunk} strokeWidth={3 + 3 * t} fill="none" strokeLinecap="round" />
      {/* 葉(奥 → 手前) */}
      {CANOPY.map(([dx, dy, s], i) => (
        <circle key={`b${i}`} cx={CX + dx * R} cy={cy + dy * R} r={s * R + 3} fill={C.leafBack} />
      ))}
      {CANOPY.map(([dx, dy, s], i) => (
        <circle key={`f${i}`} cx={CX + dx * R} cy={cy + dy * R - 2} r={s * R} fill={i % 2 ? C.leafLight : C.leaf} />
      ))}
      {fruits}
    </g>
  );
}

function Seed() {
  return (
    <g>
      <ellipse cx={CX} cy={BASE_Y - 4} rx={10} ry={7} fill={C.trunk} stroke={C.trunkDark} />
      <path d={`M${CX - 3} ${BASE_Y - 9} q3 -6 6 0`} stroke={C.leafLight} strokeWidth={2} fill="none" strokeLinecap="round" />
    </g>
  );
}

function Face({ mood }: { mood: TreeMood }) {
  const ey = 258;
  const lx = CX - 18;
  const rx = CX + 18;
  return (
    <g>
      {mood === 'sleep' ? (
        <>
          <path d={`M${lx - 5} ${ey} q5 4 10 0`} stroke={C.beige} strokeWidth={2.5} fill="none" strokeLinecap="round" />
          <path d={`M${rx - 5} ${ey} q5 4 10 0`} stroke={C.beige} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        </>
      ) : mood === 'happy' ? (
        <>
          <path d={`M${lx - 5} ${ey + 2} q5 -7 10 0`} stroke={C.beige} strokeWidth={2.8} fill="none" strokeLinecap="round" />
          <path d={`M${rx - 5} ${ey + 2} q5 -7 10 0`} stroke={C.beige} strokeWidth={2.8} fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx={lx} cy={ey} r={3.6} fill={C.beige} />
          <circle cx={rx} cy={ey} r={3.6} fill={C.beige} />
        </>
      )}
      <ellipse cx={lx - 9} cy={ey + 8} rx={6} ry={3.5} fill={C.red} opacity={mood === 'happy' ? 0.75 : 0.45} />
      <ellipse cx={rx + 9} cy={ey + 8} rx={6} ry={3.5} fill={C.red} opacity={mood === 'happy' ? 0.75 : 0.45} />
      {mood === 'happy' ? (
        <path d={`M${CX - 8} ${ey + 7} q8 9 16 0 z`} fill={C.beige} />
      ) : (
        <path d={`M${CX - 6} ${ey + 8} q6 5 12 0`} stroke={C.beige} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      )}
    </g>
  );
}

function Pot({ mood }: { mood: TreeMood }) {
  return (
    <g>
      <path d={`M${CX - 58} ${BASE_Y + 6} L${CX + 58} ${BASE_Y + 6} L${CX + 44} 292 Q${CX} 297 ${CX - 44} 292 Z`} fill={C.navy} />
      <rect x={CX - 64} y={BASE_Y - 4} width={128} height={14} rx={5} fill={C.gold} />
      <ellipse cx={CX} cy={BASE_Y} rx={54} ry={4} fill={C.soil} />
      <Face mood={mood} />
    </g>
  );
}

function Sparkles() {
  const pts: [number, number, number][] = [
    [52, 70, 1],
    [248, 60, 0.8],
    [36, 160, 0.7],
    [262, 150, 1],
    [150, 18, 0.9],
  ];
  return (
    <g className="tree-sparkles">
      {pts.map(([x, y, s], i) => (
        <path
          key={i}
          d={`M${x} ${y - 9 * s} L${x + 2.5 * s} ${y - 2.5 * s} L${x + 9 * s} ${y} L${x + 2.5 * s} ${y + 2.5 * s} L${x} ${y + 9 * s} L${x - 2.5 * s} ${y + 2.5 * s} L${x - 9 * s} ${y} L${x - 2.5 * s} ${y - 2.5 * s} Z`}
          fill={C.gold}
        />
      ))}
    </g>
  );
}

export function Tree({ monthNo, mood }: Props) {
  const stage = treeStage(monthNo);
  let plant;
  if (stage.id === 'seed') plant = <Seed />;
  else if (stage.id === 'sprout') plant = <Sprout monthNo={monthNo} />;
  else if (stage.id === 'seedling') plant = <Seedling monthNo={monthNo} />;
  else plant = <BigTree monthNo={monthNo} />;

  return (
    <svg
      className={`tree tree--${mood}`}
      viewBox="0 0 300 300"
      role="img"
      aria-label={stage.name}
    >
      <ellipse cx={CX} cy={294} rx={78} ry={6} fill={C.navy} opacity={0.12} />
      <g className="tree-body">
        <g className="tree-plant">{plant}</g>
        <Pot mood={mood} />
      </g>
      {(mood === 'happy' || stage.id === 'complete') && <Sparkles />}
    </svg>
  );
}
