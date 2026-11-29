// 見通し画面の計算(UIから独立)。CLAUDE.md 6.6・6.7。
// 表示するのは予想と比較の結果だけ。行動はすすめない。

import type { Settings, StoredRecord } from '../../data/storage';
import { latestRecord, sortedRecords, startOf } from '../../data/storage';
import type { Edition } from '../../data/assumptions';
import type { ForecastResult, Scenario, YearMonth } from '../../domain';
import {
  NO_TAX,
  PLAN_MONTHS,
  addDays,
  addMonths,
  compareYieldAndDecline,
  estimateDeposit,
  estimateFund,
  forecast,
  halfLifeYears,
  holdThenSell,
  isCompleted,
  monthNumber,
  monthSwapAfter,
  monthlyAmount,
  monthsRemaining,
  planEndDate,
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
  /** 積立の最後の月 */
  end: YearMonth;
  /** 予想の0ヶ月目が、はじめてから何ヶ月目か */
  firstMonthNo: number;
  fc: ForecastResult | null;
  after: AfterCompletion;
}

/** はじめてから monthNo ヶ月目が始まる年月(グラフの見出し用) */
export function monthLabelYM(start: Date, monthNo: number): YearMonth {
  const d = addMonths(start, monthNo - 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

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
  const tax = NO_TAX;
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
  const start = startOf(st);
  const endDate = planEndDate(start);
  const end: YearMonth = { year: endDate.getFullYear(), month: endDate.getMonth() + 1 };
  const monthly = monthlyAmount(st.frequency, st.amount);
  const completed = isCompleted(start, o.today);
  const deposit = (d: Date) => estimateDeposit(start, d, st.frequency, st.amount);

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
    const cost = last.cost ?? deposit(parseIsoDate(last.date));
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

  const started = monthNumber(start, o.today) > 0;
  let fc: ForecastResult;
  let basis: 'record' | 'plan';
  let firstMonthNo: number;
  const lastAt = last ? parseIsoDate(last.date) : null;

  if (started && last && lastAt && monthNumber(start, lastAt) > 0) {
    const at = lastAt;
    const cost = last.cost ?? deposit(at);
    let own = cost;
    let pool = 0;
    if (st.swapUse === 'FUND') {
      const est = estimateFund(cost, last.swapTotal, tax);
      own = last.own ?? est.own;
      pool = last.own != null ? Math.max(0, last.swapTotal * (1 - tax) - (cost - last.own)) : est.pool;
    }
    // 記録した日が入っている「◯ヶ月目」の、残りの日の積立分
    const atMonthNo = monthNumber(start, at);
    const periodEnd = addDays(addMonths(start, atMonthNo), -1);
    const restOfMonth = deposit(periodEnd) - deposit(at);
    fc = forecast({
      start: { units: last.units, cost, swap: last.swapTotal, own, pool },
      price,
      sw10k,
      months: Math.max(1, monthsRemaining(start, at)),
      monthly,
      step: 0,
      firstBuyAmount: restOfMonth,
      swapUse: st.swapUse,
      tax,
      scenario,
    });
    basis = 'record';
    firstMonthNo = atMonthNo;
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
