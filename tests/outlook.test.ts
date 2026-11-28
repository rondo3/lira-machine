import { describe, expect, it } from 'vitest';
import { buildOutlook, historyAnnualChange } from '../src/features/outlook/buildOutlook';
import type { Settings, StoredRecord } from '../src/data/storage';
import { CURRENT_EDITION } from '../src/data/assumptions';

const settings: Settings = {
  start: { year: 2026, month: 1 },
  daily: 460,
  swapUse: 'KEEP',
  taxPct: 20.315,
  dropThresholdPct: 10,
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
  });

  it('記録があれば、その月から最終月まで', () => {
    const o = buildOutlook({ ...base, records: [rec('2026-11-28', 32000, 13000, 3.15)], today: new Date(2026, 10, 28) });
    expect(o.basis).toBe('record');
    expect(o.firstMonthNo).toBe(11);
    expect(o.fc!.timeline).toHaveLength(110);
    // 今月の残り(11/30 月曜の1日分)だけ最初に買う
    expect(o.fc!.timeline[0].own - 237 * 460).toBeCloseTo(460, 0);
  });

  it('完成後は予想せず、これからの減り方だけ', () => {
    const o = buildOutlook({
      ...base,
      settings: { ...settings, start: { year: 2016, month: 1 } },
      records: [rec('2026-11-28', 1_000_000, 700_000, 0.8)],
      today: new Date(2026, 10, 28),
    });
    expect(o.completed).toBe(true);
    expect(o.fc).toBeNull();
    expect(o.after.monthSwap0).toBeCloseTo((1_000_000 / 10000) * 24 * 30);
    expect(o.after.halfLife).toBeCloseTo(5.42, 1);
  });

  it('過去1年の変化率は、約1年前の記録との比較', () => {
    const r = [rec('2025-11-28', 1, 0, 4.0), rec('2026-05-28', 1, 0, 3.6), rec('2026-11-28', 1, 0, 3.2)];
    expect(historyAnnualChange(r)).toBeCloseTo(-0.2, 2);
    expect(historyAnnualChange([rec('2026-11-28', 1, 0, 3.2)])).toBeNull();
  });

  it('記録が足りないと「過去1年」はAIの見立てに切り替える', () => {
    const o = buildOutlook({ ...base, choice: 'history', records: [], today: new Date(2026, 10, 28) });
    expect(o.fellBack).toBe(true);
    expect(o.scenario.kind).toBe('ai');
  });

  it('手入力 0%/年なら、レートは変わらず半分にもならない', () => {
    const o = buildOutlook({ ...base, choice: 'manual', manualAnnualPct: 0, records: [], today: new Date(2026, 10, 28) });
    expect(o.fc!.endPrice).toBeCloseTo(3.15);
    expect(o.after.halfLife).toBe(Infinity);
  });
});
