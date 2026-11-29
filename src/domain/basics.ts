// 基本の計算(CLAUDE.md 6.1〜6.4)。UIから独立した純粋関数だけを置く。

/** 1ヶ月の営業日数(年261日として) */
export const BIZ_DAYS_PER_MONTH = 261 / 12;

/** ほぼトントンとみなす幅(入れたお金の±5%) */
export const TONTON_BAND = 0.05;

export type SwapUse = 'KEEP' | 'FUND';

/** 画面では税金を考えない(2026-11-29 決定)。計算関数は税率を受け取れるが、アプリからは常に0を渡す */
export const NO_TAX = 0;

/** 1日の積立額から、1ヶ月あたりの積立額を見積もる */
export function monthlyFromDaily(daily: number): number {
  return daily * BIZ_DAYS_PER_MONTH;
}

/** 1ヶ月の積立額から、1営業日あたりの積立額(円未満切り捨て)を出す */
export function dailyFromMonthly(monthly: number): number {
  return Math.floor(monthly / BIZ_DAYS_PER_MONTH);
}

// ---------------------------------------------------------------
// 6.1 購入量
// ---------------------------------------------------------------
export interface BuyResult {
  units: number;
  /** 1Lot=1万通貨としたときのLot数 */
  lot: number;
  used: number;
  remain: number;
}

/**
 * 金額で買える通貨数。step(購入の刻み)で切り捨てる。step<=0 なら切り捨てない(連続量)。
 * 余りは使わない。
 */
export function buyUnits(amount: number, price: number, step = 1): BuyResult {
  if (price <= 0 || amount <= 0) return { units: 0, lot: 0, used: 0, remain: Math.max(0, amount) };
  const raw = amount / price;
  const units = step > 0 ? Math.floor(raw / step + 1e-9) * step : raw;
  const used = units * price;
  return { units, lot: units / 10000, used, remain: amount - used };
}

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
  /** 総投資額 */
  cost: number;
  /** 累計スワップ(税引前) */
  swap: number;
  /** 税率(0.20315 のような小数) */
  tax: number;
  swapUse: SwapUse;
  /** FUND のときの自分で入れたお金。省略時は推定する */
  own?: number;
  /** FUND のときの積立に回せるスワップ残高(税引後)。省略時は推定する */
  pool?: number;
}

export interface PositionResult {
  value: number;
  /** 全部売ったときの手元(税引後) */
  hand: number;
  own: number;
  pool: number;
  /** 入金との差 */
  diff: number;
  tonton: boolean;
  /** マシーンの購入費用(0以下なら回収済み) */
  machineCost: number;
  recoverRate: number;
}

/**
 * FUND(スワップを積立代金に回す)のとき、自分で入れたお金とスワップ残高を推定する。
 * 税引後スワップは、手に入りしだい積立代金に回したと考える(15.2 決定:推定+手入力で上書き)。
 */
export function estimateFund(cost: number, swap: number, tax: number): { own: number; pool: number } {
  const net = Math.max(0, swap) * (1 - tax);
  const used = Math.min(net, cost);
  return { own: cost - used, pool: net - used };
}

export function evaluatePosition(p: PositionInput): PositionResult {
  const value = p.units * p.price;
  let own: number;
  let pool: number;
  let hand: number;
  if (p.swapUse === 'FUND') {
    const est = estimateFund(p.cost, p.swap, p.tax);
    own = p.own ?? est.own;
    pool = p.pool ?? est.pool;
    hand = value + pool;
  } else {
    own = p.cost;
    pool = 0;
    hand = value + p.swap * (1 - p.tax);
  }
  const diff = hand - own;
  const machineCost = p.cost - p.swap;
  return {
    value,
    hand,
    own,
    pool,
    diff,
    tonton: own > 0 && Math.abs(diff) <= own * TONTON_BAND,
    machineCost,
    recoverRate: p.cost > 0 ? p.swap / p.cost : 0,
  };
}
