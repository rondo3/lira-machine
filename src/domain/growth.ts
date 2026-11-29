// 育成(CLAUDE.md 7章・15.2)。
// 木は「経過月数」だけで育つ。金額やレートでは育ち方が変わらない。
// 放っておいても弱らない・枯れない。

import { PLAN_MONTHS } from './calendar';

export type TreeStageId = 'seed' | 'sprout' | 'seedling' | 'young' | 'tree' | 'big' | 'complete';

export interface TreeStage {
  id: TreeStageId;
  name: string;
  /** この段階が始まる月(何ヶ月目から) */
  fromMonth: number;
}

export const TREE_STAGES: readonly TreeStage[] = [
  { id: 'seed', name: 'たね', fromMonth: 0 },
  { id: 'sprout', name: 'め', fromMonth: 1 },
  { id: 'seedling', name: 'なえぎ', fromMonth: 3 },
  { id: 'young', name: 'わかぎ', fromMonth: 12 },
  { id: 'tree', name: 'き', fromMonth: 36 },
  { id: 'big', name: 'おおきな き', fromMonth: 72 },
  { id: 'complete', name: 'みのりの き', fromMonth: PLAN_MONTHS },
];

export function treeStage(monthNo: number): TreeStage {
  let s = TREE_STAGES[0];
  for (const t of TREE_STAGES) if (monthNo >= t.fromMonth) s = t;
  return s;
}

/** 次の段階と、そこまでの残り月数(完成していれば null) */
export function nextStage(monthNo: number): { stage: TreeStage; inMonths: number } | null {
  const next = TREE_STAGES.find((t) => t.fromMonth > monthNo);
  return next ? { stage: next, inMonths: next.fromMonth - monthNo } : null;
}

export function progressRatio(monthNo: number, planMonths = PLAN_MONTHS): number {
  return Math.max(0, Math.min(1, monthNo / planMonths));
}

// ---------------------------------------------------------------
// 記録の形(バッジは作らない:2026-11-29 決定)
// ---------------------------------------------------------------

export interface CheckinRecord {
  /** YYYY-MM-DD */
  date: string;
  /** 持っている量(通貨) */
  units: number;
  /** スワップの合計(受け取り済みも含む) */
  swapTotal: number;
  /** その時のレート(任意) */
  price?: number;
}

export interface ReviewRecord {
  year: number;
  /** 以前の版で選んだ結論(今の版では記録しない) */
  decision?: 'continue' | 'pause' | 'rethink';
}
