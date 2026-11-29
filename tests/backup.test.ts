import { describe, expect, it } from 'vitest';
import { backupFileName, makeBackup, parseBackup } from '../src/data/backup';
import type { AppData } from '../src/data/storage';

const data: AppData = {
  version: 1,
  disclaimerAccepted: true,
  settings: { startDate: '2026-01-01', frequency: 'monthly', amount: 10000 },
  records: [
    { date: '2026-11-28', units: 32000, swapTotal: 13000, price: 3.15, sw10k: 24 },
    { date: '2026-10-31', units: 29000, swapTotal: 11000, price: 3.3, sw10k: 24, cost: 100000 },
  ],
  reviews: [
    { year: 2027, date: '2027-01-15', price: 3, sw10k: 24, units: 35000, swapTotal: 15000, daySwap: 84 },
  ],
  lastVisit: '2026-11-28T04:00:00.000Z',
};

const roundTrip = (d: unknown) => parseBackup(JSON.stringify(d));

describe('データの控え', () => {
  it('書き出したものを、そのまま読み込める(記録は日付順に並ぶ)', () => {
    const r = roundTrip(makeBackup(data, new Date('2026-11-28T05:00:00Z')));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.exportedAt).toBe('2026-11-28T05:00:00.000Z');
    expect(r.data.settings).toEqual(data.settings);
    expect(r.data.records.map((x) => x.date)).toEqual(['2026-10-31', '2026-11-28']);
    expect(r.data.records[0].cost).toBe(100000);
    expect(r.data.reviews[0].daySwap).toBe(84);
  });

  it('知らない項目は取りこまない', () => {
    const b = makeBackup(data) as unknown as { data: { records: Record<string, unknown>[] } };
    b.data.records[0].accountNumber = '1234567';
    const r = roundTrip(b);
    expect(r.ok && 'accountNumber' in r.data.records[0]).toBe(false);
  });

  it('JSONでないファイル・ほかのアプリのファイルは断る', () => {
    expect(parseBackup('hello').ok).toBe(false);
    expect(roundTrip({ app: 'other', data }).ok).toBe(false);
  });

  it('壊れた記録があれば断る', () => {
    const bad = makeBackup({ ...data, records: [{ ...data.records[0], price: -1 }] });
    expect(roundTrip(bad).ok).toBe(false);
    const badSettings = makeBackup({ ...data, settings: { ...data.settings!, amount: -1 } });
    expect(roundTrip(badSettings).ok).toBe(false);
  });

  it('以前の版の項目(スワップの使い方・税率・点検の結論やメモ)は読み捨てる', () => {
    const odd = makeBackup({
      ...data,
      settings: { ...data.settings!, swapUse: 'FUND', taxPct: 50, dropThresholdPct: 30 } as never,
      reviews: [{ ...data.reviews[0], decision: 'continue', policy: 'calm', memo: 'メモ' } as never],
      records: [{ ...data.records[0], own: 5000 } as never],
    });
    const r = roundTrip(odd);
    expect(r.ok && r.data.settings).toEqual({ startDate: '2026-01-01', frequency: 'monthly', amount: 10000 });
    expect(r.ok && Object.keys(r.data.reviews[0]).sort()).toEqual(['date', 'daySwap', 'price', 'sw10k', 'swapTotal', 'units', 'year']);
    expect(r.ok && 'own' in r.data.records[0]).toBe(false);
  });

  it('前の形の控え(はじめた月・毎営業日の額)も、その月の1日・毎営業日として読み込める', () => {
    const old = makeBackup(data) as unknown as { data: { settings: unknown } };
    old.data.settings = { start: { year: 2026, month: 3 }, daily: 460, swapUse: 'KEEP', taxPct: 20.315, dropThresholdPct: 10 };
    const r = roundTrip(old);
    expect(r.ok && r.data.settings).toEqual({
      startDate: '2026-03-01', frequency: 'daily', amount: 460,
    });
  });

  it('AIの見立ても控えに入り、読み込める', () => {
    const aiView = { dep1Years: 3, dep1Pct: 20, dep2Pct: 10, swapEndPct: 15, asOf: '2027-01-10' };
    const r = roundTrip(makeBackup({ ...data, aiView }));
    expect(r.ok && r.data.aiView).toEqual(aiView);
  });

  it('ファイル名', () => {
    expect(backupFileName(new Date(2026, 10, 28))).toBe('torkorira-machine-20261128.json');
  });
});
