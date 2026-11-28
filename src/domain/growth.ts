// 育成(CLAUDE.md 7章・15.2)。
// 木は「経過月数」だけで育つ。金額やレートでは育ち方が変わらない。
// 放っておいても弱らない・枯れない。

import type { YearMonth } from './calendar';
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
// バッジ(報酬は「続けたこと」「点検したこと」にだけ与える。金額には与えない)
// ---------------------------------------------------------------

export interface CheckinRecord {
  /** YYYY-MM-DD */
  date: string;
  /** 持っている量(通貨) */
  units: number;
  /** スワップの合計(受け取り済みも含む・税引前) */
  swapTotal: number;
  /** その時のレート(任意) */
  price?: number;
}

export interface ReviewRecord {
  year: number;
  decision: 'continue' | 'pause' | 'rethink';
}

export type BadgeId =
  | 'first-record'
  | 'year-1'
  | 'year-3'
  | 'year-5'
  | 'review'
  | 'steady-through-drop'
  | 'complete';

export interface Badge {
  id: BadgeId;
  name: string;
  description: string;
}

export const BADGES: Record<BadgeId, Badge> = {
  'first-record': { id: 'first-record', name: 'はじめての記録', description: 'はじめて木の様子を記録しました' },
  'year-1': { id: 'year-1', name: '1年つづいた', description: '12ヶ月、積立がつづきました' },
  'year-3': { id: 'year-3', name: '3年つづいた', description: '36ヶ月、積立がつづきました' },
  'year-5': { id: 'year-5', name: '5年つづいた', description: '60ヶ月、積立がつづきました。折り返しです' },
  review: { id: 'review', name: '年に1回の点検', description: '年に1回の点検をしました' },
  'steady-through-drop': {
    id: 'steady-through-drop',
    name: 'あらしの月もつづけた',
    description: 'レートが大きく下がった月も、積立がつづいていました',
  },
  complete: { id: 'complete', name: '10年で完成', description: '120ヶ月。木が完成しました' },
};

export interface BadgeInput {
  start: YearMonth;
  monthNo: number;
  completed: boolean;
  records: CheckinRecord[];
  reviews: ReviewRecord[];
  /** 「急落」とみなす前回比の下落率(初期値 0.10) */
  dropThreshold?: number;
}

/** 前回の記録よりレートが threshold 以上下がり、それでも持っている量が増えていた記録 */
export function findSteadyThroughDrop(records: CheckinRecord[], threshold = 0.1): CheckinRecord[] {
  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
  const hits: CheckinRecord[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    if (prev.price == null || cur.price == null || prev.price <= 0) continue;
    if (cur.price <= prev.price * (1 - threshold) && cur.units > prev.units) hits.push(cur);
  }
  return hits;
}

export function earnedBadges(b: BadgeInput): Badge[] {
  const ids: BadgeId[] = [];
  if (b.records.length > 0) ids.push('first-record');
  if (b.monthNo >= 12) ids.push('year-1');
  if (b.monthNo >= 36) ids.push('year-3');
  if (b.monthNo >= 60) ids.push('year-5');
  if (b.reviews.length > 0) ids.push('review');
  if (findSteadyThroughDrop(b.records, b.dropThreshold ?? 0.1).length > 0) ids.push('steady-through-drop');
  if (b.completed || b.monthNo >= PLAN_MONTHS) ids.push('complete');
  return ids.map((id) => BADGES[id]);
}
