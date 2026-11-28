// 見通し画面の計算(UIから独立)。CLAUDE.md 6.6・6.7。
// 表示するのは予想と比較の結果だけ。行動はすすめない。

import type { Settings, StoredRecord } from '../../data/storage';
import { latestRecord, sortedRecords } from '../../data/storage';
import type { Edition } from '../../data/assumptions';
import type { ForecastResult, Scenario, YearMonth } from '../../domain';
import {
  PLAN_MONTHS,
  compareYieldAndDecline,
  estimateDeposit,
  estimateFund,
  forecast,
  halfLifeYears,
  holdThenSell,
  isCompleted,
  monthNumber,
  monthSwapAfter,
  monthlyFromDaily,
  monthsRemaining,
  swapIncome,
  swapYield,
} from '../../domain';
import { parseIsoDate } from '../../format';

export type ScenarioChoice = 'ai' | 'history' | 'manual';

export interface OutlookInput {
  settings: Settings;
  records: StoredRecord[];
  today: Date;
  choice: ScenarioChoice;
  /** 手入力の年間変化率(%)。-15 なら毎年15%下落 */
  manualAnnualPct: number;
  edition: Edition;
}

export interface AfterCompletion {
  /** 完成時の月額スワップ */
  monthSwap0: number;
  in5: number;
  in10: number;
  halfLife: number;
  /** 完成後の年間下落率 */
  d: number;
  /** 完成後のスワップ利回り */
  y: number;
  compare: ReturnType<typeof compareYieldAndDecline>;
  /** さらに10年持って売った場合 */
  sell10: { hand: number; own: number; diff: number };
}

export interface OutlookResult {
  completed: boolean;
  /** record = あなたの記録から / plan = はじめから10年続けた場合 */
  basis: 'record' | 'plan';
  price: number;
  sw10k: number;
  scenario: Scenario;
  /** 過去1年の変化率(記録が足りなければ null) */
  historyAnnual: number | null;
  /** 選んだ前提が使えず、AIの見立てに切り替えた */
  fellBack: boolean;
  end: YearMonth;
  /** 予想の0ヶ月目が、はじめてから何ヶ月目か */
  firstMonthNo: number;
  fc: ForecastResult | null;
  after: AfterCompletion;
}

const addMonths = (ym: YearMonth, n: number): YearMonth => {
  const i = ym.year * 12 + ym.month - 1 + n;
  return { year: Math.floor(i / 12), month: (i % 12) + 1 };
};

/** いちばん新しい記録と、その約1年前(300〜430日前)の記録から、年間変化率を出す */
export function historyAnnualChange(records: StoredRecord[]): number | null {
  const s = sortedRecords(records);
  const last = s[s.length - 1];
  if (!last) return null;
  const lastT = parseIsoDate(last.date).getTime();
  let best: StoredRecord | null = null;
  let bestGap = Infinity;
  for (const r of s) {
    const days = (lastT - parseIsoDate(r.date).getTime()) / 86400000;
    if (days < 300 || days > 430 || r.price <= 0) continue;
    const gap = Math.abs(days - 365);
    if (gap < bestGap) {
      best = r;
      bestGap = gap;
    }
  }
  if (!best) return null;
  const days = (lastT - parseIsoDate(best.date).getTime()) / 86400000;
  return Math.pow(last.price / best.price, 365 / days) - 1;
}

export function buildOutlook(o: OutlookInput): OutlookResult {
  const { settings: st, edition: ed } = o;
  const tax = st.taxPct / 100;
  const last = latestRecord(o.records);
  const price = last?.price ?? ed.price;
  const sw10k = last?.sw10k ?? ed.sw10k;
  const historyAnnual = historyAnnualChange(o.records);
  const ai: Scenario = {
    kind: 'ai',
    dep1: ed.ai.dep1Pct / 100,
    dep2: ed.ai.dep2Pct / 100,
    dep1Years: ed.ai.dep1Years,
    swapEnd: ed.ai.swapEndPct / 100,
  };
  let scenario: Scenario = ai;
  let fellBack = false;
  if (o.choice === 'manual') scenario = { kind: 'constant', annual: o.manualAnnualPct / 100 };
  if (o.choice === 'history') {
    if (historyAnnual != null) scenario = { kind: 'constant', annual: Math.max(-0.95, historyAnnual) };
    else fellBack = true;
  }
  const declineAfter = scenario.kind === 'ai' ? scenario.dep2 : -scenario.annual;
  const end = addMonths(st.start, PLAN_MONTHS - 1);
  const monthly = monthlyFromDaily(st.daily);
  const completed = isCompleted(st.start, o.today);

  const afterFrom = (units: number, p: number, swap: number, own: number, y: number, monthSwap0: number): AfterCompletion => {
    const sell = holdThenSell({ units, price: p, swap, own, years: 10, d: declineAfter, y, tax });
    return {
      monthSwap0,
      in5: monthSwapAfter(monthSwap0, declineAfter, 5),
      in10: monthSwapAfter(monthSwap0, declineAfter, 10),
      halfLife: halfLifeYears(declineAfter),
      d: declineAfter,
      y,
      compare: compareYieldAndDecline(y, declineAfter, tax),
      sell10: { hand: sell.hand, own, diff: sell.diff },
    };
  };

  // 完成後:予想はせず、記録から「これから」の減り方だけを出す
  if (completed && last) {
    const cost = last.cost ?? estimateDeposit(st.start, parseIsoDate(last.date), st.daily);
    const own = st.swapUse === 'FUND' ? (last.own ?? estimateFund(cost, last.swapTotal, tax).own) : cost;
    return {
      completed,
      basis: 'record',
      price,
      sw10k,
      scenario,
      historyAnnual,
      fellBack,
      end,
      firstMonthNo: PLAN_MONTHS,
      fc: null,
      after: afterFrom(last.units, price, last.swapTotal, own, swapYield(sw10k, price), swapIncome(last.units, sw10k).month),
    };
  }

  const started = monthNumber(st.start, o.today) > 0;
  let fc: ForecastResult;
  let basis: 'record' | 'plan';
  let firstMonthNo: number;

  if (started && last) {
    const at = parseIsoDate(last.date);
    const cost = last.cost ?? estimateDeposit(st.start, at, st.daily);
    let own = cost;
    let pool = 0;
    if (st.swapUse === 'FUND') {
      const est = estimateFund(cost, last.swapTotal, tax);
      own = last.own ?? est.own;
      pool = last.own != null ? Math.max(0, last.swapTotal * (1 - tax) - (cost - last.own)) : est.pool;
    }
    const monthEnd = new Date(at.getFullYear(), at.getMonth() + 1, 0);
    const restOfMonth = estimateDeposit(st.start, monthEnd, st.daily) - estimateDeposit(st.start, at, st.daily);
    fc = forecast({
      start: { units: last.units, cost, swap: last.swapTotal, own, pool },
      price,
      sw10k,
      months: Math.max(1, monthsRemaining(st.start, at)),
      monthly,
      step: 0,
      firstBuyAmount: restOfMonth,
      swapUse: st.swapUse,
      tax,
      scenario,
    });
    basis = 'record';
    firstMonthNo = monthNumber(st.start, at);
  } else {
    fc = forecast({
      start: { units: 0, cost: 0, swap: 0, own: 0, pool: 0 },
      price,
      sw10k,
      months: PLAN_MONTHS,
      monthly,
      step: 0,
      swapUse: st.swapUse,
      tax,
      scenario,
    });
    basis = 'plan';
    firstMonthNo = 1;
  }

  return {
    completed: false,
    basis,
    price,
    sw10k,
    scenario,
    historyAnnual,
    fellBack,
    end,
    firstMonthNo,
    fc,
    after: afterFrom(fc.units, fc.endPrice, fc.swap, fc.own, fc.endYield, fc.monthSwap),
  };
}
