// 基本の計算(CLAUDE.md 6.2〜6.4)。UIから独立した純粋関数だけを置く。
// 税金は考えない。スワップは「受け取って貯める」だけ(15.2 決定)。

/** 1ヶ月の営業日数(年261日として) */
export const BIZ_DAYS_PER_MONTH = 261 / 12;

/** ほぼトントンとみなす幅(入れたお金の±5%) */
export const TONTON_BAND = 0.05;

// ---------------------------------------------------------------
// 6.4 スワップ
// ---------------------------------------------------------------
/** スワップ年利(例:24円・3.15円 → 約0.278) */
export function swapYield(sw10k: number, price: number): number {
  if (price <= 0) return 0;
  return (sw10k * 365) / (price * 10000);
}

export interface SwapIncome {
  day: number;
  month: number;
  year: number;
}

/** 保有量から、日額・月額(30日)・年額のスワップを出す */
export function swapIncome(units: number, sw10k: number, daysPerMonth = 30): SwapIncome {
  const day = (units / 10000) * sw10k;
  return { day, month: day * daysPerMonth, year: day * 365 };
}

// ---------------------------------------------------------------
// 6.2 / 6.3 評価・手元・トントン判定・購入費用
// ---------------------------------------------------------------
export interface PositionInput {
  units: number;
  price: number;
  /** 入れたお金(総投資額) */
  cost: number;
  /** スワップの合計 */
  swap: number;
}

export interface PositionResult {
  value: number;
  /** 全部売ったときの手元(評価額 + スワップの合計) */
  hand: number;
  /** 入金との差 */
  diff: number;
  tonton: boolean;
  /** 木(マシーン)の購入費用。0以下なら回収済み */
  machineCost: number;
  recoverRate: number;
}

export function evaluatePosition(p: PositionInput): PositionResult {
  const value = p.units * p.price;
  const hand = value + p.swap;
  const diff = hand - p.cost;
  return {
    value,
    hand,
    diff,
    tonton: p.cost > 0 && Math.abs(diff) <= p.cost * TONTON_BAND,
    machineCost: p.cost - p.swap,
    recoverRate: p.cost > 0 ? p.swap / p.cost : 0,
  };
}
