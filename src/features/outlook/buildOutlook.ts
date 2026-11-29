// 見通し画面の計算(UIから独立)。CLAUDE.md 6.6・6.7。
// 表示するのは予想と比較の結果だけ。行動はすすめない。

import type { AiView, Settings, StoredRecord } from '../../data/storage';
import { editionAiView, latestRecord, planMonthsOf, startOf } from '../../data/storage';
import type { Edition } from '../../data/assumptions';
import type { ForecastResult, Scenario, YearMonth } from '../../domain';
import {
  addDays,
  addMonths,
  compareYieldAndDecline,
  estimateDeposit,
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

export type ScenarioChoice = 'ai' | 'manual';

export interface OutlookInput {
  settings: Settings;
  records: StoredRecord[];
  today: Date;
  choice: ScenarioChoice;
  /** 手入力の年間変化率(%)。-15 なら毎年15%下落 */
  manualAnnualPct: number;
  edition: Edition;
  /** AIの見立て(AI点検で出してもらい、ユーザーが入れた数字)。なければ年度版 */
  aiView?: AiView;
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
  sell10: { hand: number; diff: number };
}

export interface OutlookResult {
  completed: boolean;
  /** record = あなたの記録から / plan = はじめから完成まで続けた場合 */
  basis: 'record' | 'plan';
  price: number;
  sw10k: number;
  scenario: Scenario;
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

export function buildOutlook(o: OutlookInput): OutlookResult {
  const { settings: st, edition: ed } = o;
  const last = latestRecord(o.records);
  const price = last?.price ?? ed.price;
  const sw10k = last?.sw10k ?? ed.sw10k;
  const v = o.aiView ?? editionAiView();
  const decline = v.declinePct / 100;
  const scenario: Scenario =
    o.choice === 'manual'
      ? { kind: 'constant', annual: o.manualAnnualPct / 100 }
      : { kind: 'ai', dep1: decline, dep2: decline, dep1Years: 0, swapEnd: v.swapEndPct / 100 };
  const declineAfter = scenario.kind === 'ai' ? scenario.dep2 : -scenario.annual;
  const start = startOf(st);
  const plan = planMonthsOf(st);
  const endDate = planEndDate(start, plan);
  const end: YearMonth = { year: endDate.getFullYear(), month: endDate.getMonth() + 1 };
  const monthly = monthlyAmount(st.frequency, st.amount);
  const deposit = (d: Date) => estimateDeposit(start, d, st.frequency, st.amount, plan);

  const afterFrom = (units: number, p: number, swap: number, cost: number, y: number, monthSwap0: number): AfterCompletion => {
    const sell = holdThenSell({ units, price: p, swap, cost, years: 10, d: declineAfter, y });
    return {
      monthSwap0,
      in5: monthSwapAfter(monthSwap0, declineAfter, 5),
      in10: monthSwapAfter(monthSwap0, declineAfter, 10),
      halfLife: halfLifeYears(declineAfter),
      d: declineAfter,
      y,
      compare: compareYieldAndDecline(y, declineAfter),
      sell10: { hand: sell.hand, diff: sell.diff },
    };
  };

  // 完成後:予想はせず、記録から「これから」の減り方だけを出す
  if (isCompleted(start, o.today, plan) && last) {
    const cost = last.cost ?? deposit(parseIsoDate(last.date));
    return {
      completed: true,
      basis: 'record',
      price,
      sw10k,
      scenario,
      end,
      firstMonthNo: plan,
      fc: null,
      after: afterFrom(last.units, price, last.swapTotal, cost, swapYield(sw10k, price), swapIncome(last.units, sw10k).month),
    };
  }

  const lastAt = last ? parseIsoDate(last.date) : null;
  const atMonthNo = lastAt ? monthNumber(start, lastAt, plan) : 0;
  let fc: ForecastResult;
  let basis: 'record' | 'plan';
  let firstMonthNo: number;

  if (last && lastAt && atMonthNo > 0 && monthNumber(start, o.today, plan) > 0) {
    // 記録した日が入っている「◯ヶ月目」の、残りの日の積立分を最初に買う
    const periodEnd = addDays(addMonths(start, atMonthNo), -1);
    fc = forecast({
      start: { units: last.units, cost: last.cost ?? deposit(lastAt), swap: last.swapTotal },
      price,
      sw10k,
      months: Math.max(1, monthsRemaining(start, lastAt, plan)),
      monthly,
      firstBuyAmount: deposit(periodEnd) - deposit(lastAt),
      scenario,
    });
    basis = 'record';
    firstMonthNo = atMonthNo;
  } else {
    fc = forecast({ start: { units: 0, cost: 0, swap: 0 }, price, sw10k, months: plan, monthly, scenario });
    basis = 'plan';
    firstMonthNo = 1;
  }

  return {
    completed: false,
    basis,
    price,
    sw10k,
    scenario,
    end,
    firstMonthNo,
    fc,
    after: afterFrom(fc.units, fc.endPrice, fc.swap, fc.cost, fc.endYield, fc.monthSwap),
  };
}
