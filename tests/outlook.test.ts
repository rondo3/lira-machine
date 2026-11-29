import { describe, expect, it } from 'vitest';
import { buildOutlook, monthLabelYM } from '../src/features/outlook/buildOutlook';
import type { Settings, StoredRecord } from '../src/data/storage';
import { averageDeclinePct, normalizeAiView } from '../src/data/storage';
import { CURRENT_EDITION } from '../src/data/assumptions';

const settings: Settings = {
  startDate: '2026-01-01',
  frequency: 'daily',
  amount: 460,
  planYears: 10,
};

const rec = (date: string, units: number, swapTotal: number, price: number): StoredRecord => ({
  date, units, swapTotal, price, sw10k: 24,
});

const base = { settings, choice: 'ai' as const, manualAnnualPct: -15, edition: CURRENT_EDITION };

describe('見通し', () => {
  it('記録がなければ、はじめから120ヶ月の目安(年度版のレート)', () => {
    const o = buildOutlook({ ...base, records: [], today: new Date(2026, 10, 28) });
    expect(o.basis).toBe('plan');
    expect(o.fc!.timeline).toHaveLength(120);
    expect(o.price).toBe(3.15);
    expect(o.end).toEqual({ year: 2035, month: 12 });
    // 毎営業日460円 ≒ 月10,005円 × 120ヶ月
    expect(o.fc!.cost).toBeCloseTo(460 * 261 * 10, -1);
    expect(o.fc!.endPrice).toBeCloseTo(0.762, 2);
    // 税金は考えない:全部売ると = 評価額 + スワップの合計
    expect(o.fc!.hand).toBeCloseTo(o.fc!.value + o.fc!.swap);
  });

  it('完成を5年にすると、5年(60ヶ月)で計算する', () => {
    const o = buildOutlook({ ...base, settings: { ...settings, frequency: 'monthly', amount: 10000, planYears: 5 }, records: [], today: new Date(2026, 10, 28) });
    expect(o.fc!.timeline).toHaveLength(60);
    expect(o.end).toEqual({ year: 2030, month: 12 });
    expect(o.fc!.cost).toBe(600_000);
    // 5年後(2031年)は完成後なので、予想はせず「これから」の減り方だけ
    const done = buildOutlook({
      ...base,
      settings: { ...settings, planYears: 5 },
      records: [rec('2031-02-01', 200000, 300000, 1.5)],
      today: new Date(2031, 1, 1),
    });
    expect(done.completed).toBe(true);
    expect(done.fc).toBeNull();
  });

  it('記録があれば、その月から最終月まで', () => {
    const o = buildOutlook({ ...base, records: [rec('2026-11-28', 32000, 13000, 3.15)], today: new Date(2026, 10, 28) });
    expect(o.basis).toBe('record');
    expect(o.firstMonthNo).toBe(11);
    expect(o.fc!.timeline).toHaveLength(110);
    // 今月の残り(11/30 月曜の1日分)だけ最初に買う
    expect(o.fc!.timeline[0].cost - 237 * 460).toBeCloseTo(460, 0);
  });

  it('毎月1万円なら、今月分が済んでいれば最初の購入は0', () => {
    const monthly: Settings = { ...settings, frequency: 'monthly', amount: 10000 };
    const o = buildOutlook({ ...base, settings: monthly, records: [rec('2026-11-28', 32000, 13000, 3.15)], today: new Date(2026, 10, 28) });
    expect(o.fc!.timeline[0].cost).toBe(110000);
    expect(o.fc!.timeline[1].cost).toBe(120000);
    expect(o.fc!.cost).toBeCloseTo(1_200_000, -1);
  });

  it('グラフの見出し:月の途中に始めても、その月の年月', () => {
    expect(monthLabelYM(new Date(2026, 0, 15), 1)).toEqual({ year: 2026, month: 1 });
    expect(monthLabelYM(new Date(2026, 0, 15), 13)).toEqual({ year: 2027, month: 1 });
  });

  it('完成後は予想せず、これからの減り方だけ', () => {
    const o = buildOutlook({
      ...base,
      settings: { ...settings, startDate: '2016-01-01' },
      records: [rec('2026-11-28', 1_000_000, 700_000, 0.8)],
      today: new Date(2026, 10, 28),
    });
    expect(o.completed).toBe(true);
    expect(o.fc).toBeNull();
    expect(o.after.monthSwap0).toBeCloseTo((1_000_000 / 10000) * 24 * 30);
    // 年13.2%下落 → 約4.9年で半分
    expect(o.after.halfLife).toBeCloseTo(4.9, 1);
  });

  it('AIの見立ては、自分で入れた数字を使う(入れていなければ年度版)', () => {
    const today = new Date(2026, 10, 28);
    // 年度版(2年18%→12%)は、10年でならした年13.2%として使う
    const def = buildOutlook({ ...base, records: [], today });
    expect(def.scenario).toMatchObject({ kind: 'ai', dep1: 0.132, dep2: 0.132, swapEnd: 0.12 });
    expect(def.fc!.endPrice).toBeCloseTo(0.762, 2);
    const mine = buildOutlook({ ...base, records: [], today, aiView: { declinePct: 10, swapEndPct: 15, asOf: '2027-01-10' } });
    expect(mine.scenario).toMatchObject({ kind: 'ai', dep1: 0.1, dep2: 0.1, swapEnd: 0.15 });
    expect(mine.fc!.endYield).toBeCloseTo(0.15);
    expect(mine.fc!.endPrice).toBeCloseTo(3.15 * 0.9 ** 10, 2);
    expect(mine.after.d).toBeCloseTo(0.1);
  });

  it('見立ての数字の確かめと、前の4項目からの引き継ぎ', () => {
    expect(normalizeAiView({ declinePct: 13, swapEndPct: 12, asOf: null })).toEqual({ declinePct: 13, swapEndPct: 12, asOf: null });
    expect(normalizeAiView({ declinePct: -5, swapEndPct: 12 })?.declinePct).toBe(-5);
    expect(normalizeAiView({ declinePct: 99, swapEndPct: 12 })).toBeNull();
    // 前の形(2年18%→12%)は、ならした13.2%に
    expect(normalizeAiView({ dep1Years: 2, dep1Pct: 18, dep2Pct: 12, swapEndPct: 12, asOf: '2027-01-10' })).toEqual({
      declinePct: 13.2,
      swapEndPct: 12,
      asOf: '2027-01-10',
    });
    expect(averageDeclinePct(0, 12, 12)).toBe(12);
  });

  it('手入力 0%/年なら、レートは変わらず半分にもならない', () => {
    const o = buildOutlook({ ...base, choice: 'manual', manualAnnualPct: 0, records: [], today: new Date(2026, 10, 28) });
    expect(o.fc!.endPrice).toBeCloseTo(3.15);
    expect(o.after.halfLife).toBe(Infinity);
  });
});
