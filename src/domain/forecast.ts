// 先の予想(CLAUDE.md 6.6)と、完成後の減り方(6.7)。税金は考えない。
// mq5 の Forecast() と同じ手順:毎月「購入 → スワップ加算 → レート下落」。

import { swapYield } from './basics';

export type Scenario =
  | {
      /** AIの見立て:最初の数年は大きく下がり、スワップ利回りは最終月まで直線的に下がる */
      kind: 'ai';
      /** 最初の数年の年間下落率(0.18 など) */
      dep1: number;
      /** それ以降の年間下落率 */
      dep2: number;
      /** dep1 を使う年数 */
      dep1Years: number;
      /** 最終月のスワップ利回り(0.12 など) */
      swapEnd: number;
    }
  | {
      /** 自分で決める:年間変化率が一定(スワップ利回りは今のまま) */
      kind: 'constant';
      /** 年間変化率(-0.15 なら毎年15%下落) */
      annual: number;
    };

export interface ForecastState {
  units: number;
  /** 入れたお金の合計 */
  cost: number;
  /** スワップの合計 */
  swap: number;
}

export interface ForecastInput {
  /** いまの状態(開始前なら全部0) */
  start: ForecastState;
  /** 今のレート */
  price: number;
  /** 1万通貨あたり買いスワップ(円/日) */
  sw10k: number;
  /** シミュレーションする月数(今月から最終月まで。今月を含む) */
  months: number;
  /** 1ヶ月の積立額 */
  monthly: number;
  /** 今月だけ買う金額を変える(今月の残りの積立分だけ買うとき) */
  firstBuyAmount?: number;
  scenario: Scenario;
}

export interface ForecastMonth {
  /** 0 = 今月 */
  k: number;
  price: number;
  units: number;
  cost: number;
  swap: number;
  value: number;
  /** その月のスワップ利回り */
  yield: number;
  /** その月末に全部売ったときの手元(評価額 + スワップの合計) */
  hand: number;
}

export interface ForecastResult extends ForecastState {
  endPrice: number;
  value: number;
  hand: number;
  /** 最終月のスワップ利回り */
  endYield: number;
  /** 最終月の水準での月額スワップ(30日換算) */
  monthSwap: number;
  timeline: ForecastMonth[];
}

export function forecast(f: ForecastInput): ForecastResult {
  const y0 = swapYield(f.sw10k, f.price);
  const months = Math.max(1, Math.floor(f.months));
  const K = Math.max(1, months - 1);
  let { units, cost, swap } = f.start;
  let price = f.price;
  let y = y0;
  const timeline: ForecastMonth[] = [];

  for (let k = 0; k < months; k++) {
    const amount = k === 0 && f.firstBuyAmount != null ? Math.max(0, f.firstBuyAmount) : f.monthly;
    units += amount / price;
    cost += amount;

    y = f.scenario.kind === 'ai' ? y0 + ((f.scenario.swapEnd - y0) * Math.min(k, K)) / K : y0;
    swap += (units * price * y) / 12;

    const value = units * price;
    timeline.push({ k, price, units, cost, swap, value, yield: y, hand: value + swap });

    let d =
      f.scenario.kind === 'ai'
        ? k < f.scenario.dep1Years * 12
          ? f.scenario.dep1
          : f.scenario.dep2
        : -f.scenario.annual;
    if (d > 0.95) d = 0.95;
    price *= Math.pow(1 - d, 1 / 12);
  }

  const value = units * price;
  return {
    units,
    cost,
    swap,
    endPrice: price,
    value,
    hand: value + swap,
    endYield: y,
    monthSwap: ((units * price * y) / 365) * 30,
    timeline,
  };
}

// ---------------------------------------------------------------
// 6.7 完成後(積立なし)
// ---------------------------------------------------------------

/** t年後の月額スワップ(利回りは一定、レートだけが年率dで下がると仮定) */
export function monthSwapAfter(monthSwapAtCompletion: number, d: number, years: number): number {
  return monthSwapAtCompletion * Math.pow(1 - d, years);
}

/** 月額スワップが半分になるまでの年数。d<=0 なら半分にならない(Infinity) */
export function halfLifeYears(d: number): number {
  if (d <= 0) return Infinity;
  if (d >= 1) return 0;
  return Math.log(0.5) / Math.log(1 - d);
}

/**
 * 判断の目安の比較:スワップ利回り と 年間下落率。
 * 推奨ではなく、どちらが大きいかという比較結果だけを返す。
 */
export function compareYieldAndDecline(y: number, d: number): 'yield-higher' | 'decline-higher' | 'even' {
  if (Math.abs(y - d) < 1e-9) return 'even';
  return y > d ? 'yield-higher' : 'decline-higher';
}

export interface HoldInput {
  units: number;
  price: number;
  /** 完成時までのスワップの合計 */
  swap: number;
  /** 入れたお金の合計 */
  cost: number;
  years: number;
  /** 年間下落率 */
  d: number;
  /** スワップ利回り(一定) */
  y: number;
}

/** 完成後、積立せずに持ち続けて years 年後に全部売った場合 */
export function holdThenSell(h: HoldInput) {
  let price = h.price;
  let swap = h.swap;
  for (let k = 0; k < Math.round(h.years * 12); k++) {
    swap += (h.units * price * h.y) / 12;
    price *= Math.pow(1 - h.d, 1 / 12);
  }
  const value = h.units * price;
  const hand = value + swap;
  return { price, value, swap, hand, diff: hand - h.cost };
}
