import { describe, expect, it } from 'vitest';
import {
  buyUnits,
  swapYield,
  swapIncome,
  evaluatePosition,
  estimateFund,
  monthlyFromDaily,
  dailyFromMonthly,
  forecast,
  holdThenSell,
  halfLifeYears,
  monthSwapAfter,
  compareYieldAndDecline,
  monthNumber,
  monthsRemaining,
  isCompleted,
  yearNumber,
  countWeekdays,
  estimateDeposit,
  dayNumber,
  addMonths,
  planEndDate,
  countPurchases,
  monthlyAmount,
  frequencyLabel,
  myNumbersText,
  treeStage,
  nextStage,
  earnedBadges,
  findSteadyThroughDrop,
  checkReview,
  buildAiPrompt,
} from '../src/domain';
import a2026 from '../assumptions/2026.json';

/** 相対誤差 tol 以内 */
const near = (actual: number, expected: number, tol = 0.03) =>
  expect(Math.abs(actual - expected) / Math.abs(expected)).toBeLessThanOrEqual(tol);

const TAX = 0.20315;

describe('6.1 購入量', () => {
  it('3.15円・1万円・1,000通貨刻み → 3,000通貨 / 0.3Lot / 9,450円 / 余り550円', () => {
    const r = buyUnits(10000, 3.15, 1000);
    expect(r.units).toBe(3000);
    expect(r.lot).toBeCloseTo(0.3);
    expect(r.used).toBeCloseTo(9450);
    expect(r.remain).toBeCloseTo(550);
  });
  it('1,000通貨刻みで買えるのはレート10円以下のとき', () => {
    expect(buyUnits(10000, 10, 1000).units).toBe(1000);
    expect(buyUnits(10000, 10.01, 1000).units).toBe(0);
  });
  it('1通貨刻み', () => {
    expect(buyUnits(460, 3.15, 1).units).toBe(146);
  });
  it('レート0以下は買えない', () => {
    expect(buyUnits(10000, 0).units).toBe(0);
  });
});

describe('営業日換算', () => {
  it('毎営業日300円 → 月約6,525円', () => {
    expect(monthlyFromDaily(300)).toBeCloseTo(6525);
  });
  it('月1万円 → 1日460円', () => {
    expect(dailyFromMonthly(10000)).toBe(459);
    expect(Math.round(10000 / (261 / 12))).toBe(460);
  });
});

describe('6.4 スワップ', () => {
  it('24円・3.15円 → 年利 約27.8%', () => {
    expect(swapYield(24, 3.15)).toBeCloseTo(0.278, 3);
  });
  it('日額・月額・年額', () => {
    const s = swapIncome(30000, 24);
    expect(s.day).toBeCloseTo(72);
    expect(s.month).toBeCloseTo(2160);
    expect(s.year).toBeCloseTo(26280);
  });
});

describe('6.2 / 6.3 評価・トントン・購入費用', () => {
  it('KEEP:手元 = 評価額 + スワップ×(1−税)', () => {
    const r = evaluatePosition({ units: 100000, price: 3, cost: 330000, swap: 40000, tax: TAX, swapUse: 'KEEP' });
    expect(r.value).toBe(300000);
    expect(r.hand).toBeCloseTo(300000 + 40000 * (1 - TAX));
    expect(r.own).toBe(330000);
    expect(r.tonton).toBe(true); // 差 約+1,874円
    expect(r.machineCost).toBe(290000);
    expect(r.recoverRate).toBeCloseTo(40000 / 330000);
  });
  it('±5%を超えるとトントンではない', () => {
    const r = evaluatePosition({ units: 100000, price: 2.5, cost: 330000, swap: 0, tax: TAX, swapUse: 'KEEP' });
    expect(r.tonton).toBe(false);
    expect(r.diff).toBeCloseTo(-80000);
  });
  it('購入費用が0以下なら回収済み', () => {
    const r = evaluatePosition({ units: 1, price: 1, cost: 100, swap: 150, tax: TAX, swapUse: 'KEEP' });
    expect(r.machineCost).toBe(-50);
  });
  it('FUND:own/pool を推定し、手入力で上書きできる', () => {
    const est = estimateFund(1_000_000, 100_000, TAX);
    expect(est.own).toBeCloseTo(1_000_000 - 100_000 * (1 - TAX));
    expect(est.pool).toBeCloseTo(0);
    const r = evaluatePosition({
      units: 300000, price: 3, cost: 1_000_000, swap: 100_000, tax: TAX, swapUse: 'FUND', own: 900_000, pool: 5_000,
    });
    expect(r.own).toBe(900_000);
    expect(r.hand).toBe(905_000);
  });
});

describe('8章 参考となる試算値(mq5の計算を正とする)', () => {
  const r = forecast({
    start: { units: 0, cost: 0, swap: 0, own: 0, pool: 0 },
    price: 3.15,
    sw10k: 24.5,
    months: 120,
    monthly: 10000,
    step: 1,
    swapUse: 'KEEP',
    tax: TAX,
    scenario: { kind: 'ai', dep1: 0.18, dep2: 0.12, dep1Years: 2, swapEnd: 0.12 },
  });

  it('10年後のレート 約0.762円', () => near(r.endPrice, 0.762));
  it('10年後の評価額 約66.9万円', () => near(r.value, 669_000));
  it('10年の累計スワップ 約72.8万円', () => near(r.swap, 728_000));
  it('総投資額 約120万円', () => near(r.cost, 1_200_000, 0.01));
  it('全部売ると(税引後)約124.9万円・ほぼトントン', () => {
    near(r.hand, 1_249_000);
    expect(Math.abs(r.hand - r.own)).toBeLessThanOrEqual(r.own * 0.05);
  });
  it('10年後の月額スワップ 約6,590円', () => near(r.monthSwap, 6_590));
  it('最終月のスワップ利回りは12%', () => expect(r.endYield).toBeCloseTo(0.12));
  it('timeline は120ヶ月分', () => expect(r.timeline).toHaveLength(120));

  it('70歳(さらに10年保有・年12%下落)で売った場合の差 約−7.1万円', () => {
    const h = holdThenSell({
      units: r.units, price: r.endPrice, swap: r.swap, own: r.own, years: 10, d: 0.12, y: 0.12, tax: TAX,
    });
    near(h.diff, -70_500, 0.05);
  });
});

describe('forecast のそのほか', () => {
  const base = {
    start: { units: 0, cost: 0, swap: 0, own: 0, pool: 0 },
    price: 3.15, sw10k: 24.5, months: 120, monthly: 10000, step: 0, tax: TAX,
  } as const;

  it('一定の変化率0%なら、レートもスワップ利回りも変わらない', () => {
    const r = forecast({ ...base, swapUse: 'KEEP', scenario: { kind: 'constant', annual: 0 } });
    expect(r.endPrice).toBeCloseTo(3.15);
    expect(r.endYield).toBeCloseTo(swapYield(24.5, 3.15));
  });
  it('FUND では自分で入れるお金が総投資額より少なくなる', () => {
    const ai = { kind: 'ai', dep1: 0.18, dep2: 0.12, dep1Years: 2, swapEnd: 0.12 } as const;
    const keep = forecast({ ...base, swapUse: 'KEEP', scenario: ai });
    const fund = forecast({ ...base, swapUse: 'FUND', scenario: ai });
    expect(fund.own).toBeLessThan(fund.cost);
    expect(fund.cost).toBeCloseTo(keep.cost);
  });
  it('今月分が済んでいれば最初の購入をしない', () => {
    const r = forecast({ ...base, months: 1, skipFirstBuy: true, swapUse: 'KEEP', scenario: { kind: 'constant', annual: 0 } });
    expect(r.units).toBe(0);
  });
});

describe('6.7 完成後の減り方', () => {
  it('年12%下落 → 半分になるまで約5.4年', () => {
    expect(halfLifeYears(0.12)).toBeCloseTo(5.42, 1);
  });
  it('5年後・10年後', () => {
    expect(monthSwapAfter(6590, 0.12, 5)).toBeCloseTo(6590 * 0.88 ** 5);
    expect(monthSwapAfter(6590, 0.12, 10)).toBeCloseTo(6590 * 0.88 ** 10);
  });
  it('下落しないなら半分にならない', () => {
    expect(halfLifeYears(0)).toBe(Infinity);
  });
  it('税引後利回りと下落率の比較(推奨ではなく比較結果のみ)', () => {
    expect(compareYieldAndDecline(0.2, 0.12, TAX)).toBe('yield-higher');
    expect(compareYieldAndDecline(0.12, 0.12, TAX)).toBe('decline-higher');
  });
});

describe('期間・入金の見積もり(始めた日付から数える)', () => {
  const start = new Date(2026, 0, 1); // 2026年1月1日
  it('何日目か', () => {
    expect(dayNumber(start, new Date(2025, 11, 31))).toBe(0);
    expect(dayNumber(start, new Date(2026, 0, 1))).toBe(1);
    expect(dayNumber(start, new Date(2026, 10, 29, 21, 30))).toBe(333);
  });
  it('何ヶ月目か', () => {
    expect(monthNumber(start, new Date(2025, 11, 31))).toBe(0);
    expect(monthNumber(start, new Date(2026, 0, 15))).toBe(1);
    expect(monthNumber(start, new Date(2026, 10, 28))).toBe(11);
    expect(monthNumber(start, new Date(2035, 11, 31))).toBe(120);
    expect(monthNumber(start, new Date(2040, 0, 1))).toBe(120);
  });
  it('月の途中に始めたときは、同じ日付で次の月になる', () => {
    const mid = new Date(2026, 0, 15);
    expect(monthNumber(mid, new Date(2026, 1, 14))).toBe(1);
    expect(monthNumber(mid, new Date(2026, 1, 15))).toBe(2);
    // 1/31 に始めたら、2月は月末(2/28)で2ヶ月目
    expect(monthNumber(new Date(2026, 0, 31), new Date(2026, 1, 28))).toBe(2);
    expect(addMonths(new Date(2026, 0, 31), 1)).toEqual(new Date(2026, 1, 28));
  });
  it('完成したか・残り月数', () => {
    expect(planEndDate(start)).toEqual(new Date(2035, 11, 31));
    expect(isCompleted(start, new Date(2035, 11, 31))).toBe(false);
    expect(isCompleted(start, new Date(2036, 0, 1))).toBe(true);
    expect(monthsRemaining(start, new Date(2026, 10, 28))).toBe(110);
    expect(monthsRemaining(start, new Date(2025, 5, 1))).toBe(120);
    expect(monthsRemaining(start, new Date(2036, 5, 1))).toBe(0);
  });
  it('積立の回数', () => {
    const today = new Date(2026, 10, 29);
    expect(countPurchases(start, today, 'monthly')).toBe(11);
    expect(countPurchases(start, new Date(2026, 0, 14), 'weekly')).toBe(2);
    expect(countPurchases(start, today, 'daily')).toBe(countWeekdays(start, today));
    expect(countPurchases(start, new Date(2025, 0, 1), 'monthly')).toBe(0);
  });
  it('はじめて何年目か', () => {
    expect(yearNumber(1)).toBe(1);
    expect(yearNumber(12)).toBe(1);
    expect(yearNumber(13)).toBe(2);
    expect(yearNumber(0)).toBe(0);
  });
  it('平日の数', () => {
    // 2026/11/2(月)〜11/8(日)
    expect(countWeekdays(new Date(2026, 10, 2), new Date(2026, 10, 8))).toBe(5);
    // 2026年は平日261日
    expect(countWeekdays(new Date(2026, 0, 1), new Date(2026, 11, 31))).toBe(261);
  });
  it('入金の見積もり(積立の回数 × 1回の額)', () => {
    expect(estimateDeposit(start, new Date(2026, 10, 29), 'monthly', 10000)).toBe(110000);
    expect(estimateDeposit(start, new Date(2026, 11, 31), 'daily', 460)).toBe(261 * 460);
    // 完成後は最終日で止まる
    expect(estimateDeposit(start, new Date(2040, 0, 1), 'monthly', 10000)).toBe(1_200_000);
    expect(estimateDeposit(start, new Date(2040, 0, 1), 'daily', 460)).toBe(
      countWeekdays(new Date(2026, 0, 1), new Date(2035, 11, 31)) * 460,
    );
  });
  it('1ヶ月あたりの額と説明', () => {
    expect(monthlyAmount('monthly', 10000)).toBe(10000);
    expect(monthlyAmount('daily', 300)).toBeCloseTo(6525);
    expect(monthlyAmount('weekly', 1200)).toBeCloseTo(5200);
    expect(frequencyLabel('monthly', 10000)).toBe('毎月 10,000円');
    expect(frequencyLabel('daily', 460)).toBe('毎営業日 460円');
  });
});

describe('育成(経過月数だけで育つ)', () => {
  it('段階', () => {
    expect(treeStage(0).id).toBe('seed');
    expect(treeStage(1).id).toBe('sprout');
    expect(treeStage(11).id).toBe('seedling');
    expect(treeStage(12).id).toBe('young');
    expect(treeStage(119).id).toBe('big');
    expect(treeStage(120).id).toBe('complete');
  });
  it('次の段階まで', () => {
    expect(nextStage(11)).toMatchObject({ stage: { id: 'young' }, inMonths: 1 });
    expect(nextStage(120)).toBeNull();
  });
});

describe('バッジ(続けたこと・点検したことにだけ与える)', () => {
  const records = [
    { date: '2026-09-30', units: 100000, swapTotal: 30000, price: 3.3 },
    { date: '2026-10-31', units: 103000, swapTotal: 37000, price: 2.9 }, // −12.1%
    { date: '2026-11-28', units: 106000, swapTotal: 44000, price: 2.85 },
  ];
  it('急落(前回比10%以上)の月も持っている量が増えていた', () => {
    expect(findSteadyThroughDrop(records)).toHaveLength(1);
    expect(findSteadyThroughDrop(records, 0.15)).toHaveLength(0);
  });
  it('付与されるバッジ', () => {
    const ids = earnedBadges({ monthNo: 13, completed: false, records, reviews: [{ year: 2027, decision: 'continue' }] })
      .map((b) => b.id);
    expect(ids).toEqual(['first-record', 'year-1', 'review', 'steady-through-drop']);
  });
  it('記録がなくても月数のバッジはもらえる', () => {
    const ids = earnedBadges({ monthNo: 120, completed: true, records: [], reviews: [] }).map((b) => b.id);
    expect(ids).toEqual(['year-1', 'year-3', 'year-5', 'complete']);
  });
});

describe('9章 年1回の点検', () => {
  it('年利15%以上なら目安の範囲内', () => {
    const r = checkReview({ price: 3.15, sw10k: 24 });
    expect(r.belowMinYield).toBe(false);
    expect(r.negativeSwap).toBe(false);
  });
  it('年利15%未満なら「休む」目安', () => {
    expect(checkReview({ price: 3.15, sw10k: 12 }).belowMinYield).toBe(true);
  });
  it('マイナスなら「止める」目安', () => {
    expect(checkReview({ price: 3.15, sw10k: -1 }).negativeSwap).toBe(true);
  });
  it('文面に売買をすすめる言葉を含まない', () => {
    const all = [
      ...checkReview({ price: 3.15, sw10k: 24 }).messages,
      ...checkReview({ price: 3.15, sw10k: 12 }).messages,
      ...checkReview({ price: 3.15, sw10k: -1 }).messages,
    ].join('');
    expect(all).not.toMatch(/買い時|買うべき|売るべき|今が/);
  });
  const numbers = {
    startDate: '2026年1月1日',
    dayNo: 333,
    yearNo: 1,
    buyRule: '毎月 10,000円',
    monthly: 10000,
    deposit: 110000,
    units: 32000,
    swapTotal: 13000,
    swapUse: '受け取って貯める',
    price: 3.15,
    recordedOn: '11月28日',
  };
  const assumptions = { label: '2026年度版', dep1Pct: 18, dep1Years: 2, dep2Pct: 12, swapNowPct: 28, swapEndPct: 12, minYieldPct: 15 };

  it('自分の数字', () => {
    expect(myNumbersText(numbers).split('\n')).toEqual([
      '・始めた日:2026年1月1日(今日で333日目・1年目)',
      '・1回の積立額:毎月 10,000円(1ヶ月あたり約10,000円)',
      '・入金の合計(見積もり):約110,000円',
      '・持っている量:32,000通貨(リラ)',
      '・スワップの合計(受け取り済み分も含む):13,000円',
      '・スワップの使い方:受け取って貯める',
      '・記録したレート:3.15円(11月28日時点)',
    ]);
  });

  it('AIに送る文章は、資料の趣旨+点検のお願い+自分の数字(資料の添付なしで使える)', () => {
    const t = buildAiPrompt(numbers, assumptions);
    expect(t.indexOf('【トルコリラマシーンのしくみとルール')).toBe(0);
    expect(t).toContain('レバレッジ1倍');
    expect(t).toContain('最大120万円');
    expect(t).toContain('最初の2年が年18%、その後は年12%');
    expect(t).toContain('今の約28%から12%へ');
    expect(t).toContain('あなたは「トルコリラマシーン」の年1回の点検係です。上の【しくみとルール】に従って');
    expect(t).not.toContain('添付スライド');
    expect(t.trimEnd().endsWith('・記録したレート:3.15円(11月28日時点)')).toBe(true);
    expect(t).not.toMatch(/買い時|買うべき|売るべき/);
  });
});

describe('年度版 2026', () => {
  it('前提数値', () => {
    expect(a2026.price).toBe(3.15);
    expect(a2026.ai).toMatchObject({ dep1Pct: 18, dep2Pct: 12, swapEndPct: 12 });
    expect(a2026.taxRatePct).toBe(20.315);
  });
});
