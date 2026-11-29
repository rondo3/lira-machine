// 育成(CLAUDE.md 7章・15.2)。
// 木は「経過月数」だけで育つ。金額やレートでは育ち方が変わらない。
// 完成までの年数(設定)に合わせて、段階の切り替わりが伸び縮みする。
// 放っておいても弱らない・枯れない。

import { PLAN_MONTHS } from './calendar';

export type TreeStageId = 'seed' | 'sprout' | 'seedling' | 'young' | 'tree' | 'big' | 'complete';

export interface TreeStage {
  id: TreeStageId;
  name: string;
  /** 10年(120ヶ月)で完成するときに、この段階が始まる月 */
  fromMonth: number;
}

/** 10年(120ヶ月)を基準にした段階。年数が違うときは同じ割合で伸び縮みさせる */
export const TREE_STAGES: readonly TreeStage[] = [
  { id: 'seed', name: 'たね', fromMonth: 0 },
  { id: 'sprout', name: 'め', fromMonth: 1 },
  { id: 'seedling', name: 'なえぎ', fromMonth: 3 },
  { id: 'young', name: 'わかぎ', fromMonth: 12 },
  { id: 'tree', name: 'き', fromMonth: 36 },
  { id: 'big', name: 'おおきな き', fromMonth: 72 },
  { id: 'complete', name: 'みのりの き', fromMonth: PLAN_MONTHS },
];

/** 完成まで planMonths ヶ月のときの、各段階が始まる月(必ず1ヶ月以上ずつ進む) */
export function stageStartMonths(planMonths = PLAN_MONTHS): number[] {
  const out: number[] = [];
  TREE_STAGES.forEach((t, i) => {
    if (i === 0) return out.push(0);
    if (t.id === 'complete') return out.push(planMonths);
    const scaled = Math.max(1, Math.ceil((t.fromMonth * planMonths) / PLAN_MONTHS));
    out.push(Math.max(scaled, out[i - 1] + 1));
  });
  // 年数が短いと完成に追いつくことがあるので、完成の手前に収める
  for (let i = out.length - 2; i > 0; i--) out[i] = Math.min(out[i], out[i + 1] - 1);
  return out;
}

function stageIndex(monthNo: number, planMonths: number): number {
  const starts = stageStartMonths(planMonths);
  let idx = 0;
  starts.forEach((m, i) => {
    if (monthNo >= m) idx = i;
  });
  return idx;
}

export function treeStage(monthNo: number, planMonths = PLAN_MONTHS): TreeStage {
  return TREE_STAGES[stageIndex(monthNo, planMonths)];
}

/** 次の段階と、そこまでの残り月数(完成していれば null) */
export function nextStage(monthNo: number, planMonths = PLAN_MONTHS): { stage: TreeStage; inMonths: number } | null {
  const i = stageIndex(monthNo, planMonths);
  if (i >= TREE_STAGES.length - 1) return null;
  return { stage: TREE_STAGES[i + 1], inMonths: stageStartMonths(planMonths)[i + 1] - monthNo };
}

/**
 * 絵を描くための「10年基準の月数」。今の段階の中での進み具合を、120ヶ月の物差しに写す。
 * (例:5年で完成なら、30ヶ月目は10年基準の約60ヶ月目の姿)
 */
export function growthMonth(monthNo: number, planMonths = PLAN_MONTHS): number {
  if (monthNo <= 0) return 0;
  if (monthNo >= planMonths) return PLAN_MONTHS;
  const starts = stageStartMonths(planMonths);
  const i = stageIndex(monthNo, planMonths);
  const a = starts[i];
  const b = starts[i + 1];
  const A = TREE_STAGES[i].fromMonth;
  const B = TREE_STAGES[i + 1].fromMonth;
  return A + ((monthNo - a) * (B - A)) / (b - a);
}
