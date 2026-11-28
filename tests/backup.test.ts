import { describe, expect, it } from 'vitest';
import { backupFileName, makeBackup, parseBackup } from '../src/data/backup';
import type { AppData } from '../src/data/storage';

const data: AppData = {
  version: 1,
  disclaimerAccepted: true,
  settings: { start: { year: 2026, month: 1 }, daily: 460, swapUse: 'KEEP', taxPct: 20.315, dropThresholdPct: 10 },
  records: [
    { date: '2026-11-28', units: 32000, swapTotal: 13000, price: 3.15, sw10k: 24 },
    { date: '2026-10-31', units: 29000, swapTotal: 11000, price: 3.3, sw10k: 24, cost: 100000 },
  ],
  reviews: [
    { year: 2027, date: '2027-01-15', decision: 'continue', policy: 'calm', price: 3, sw10k: 24, units: 35000, swapTotal: 15000, memo: 'AIも続ける' },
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
    expect(r.data.reviews[0].memo).toBe('AIも続ける');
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
    const badSettings = makeBackup({ ...data, settings: { ...data.settings!, swapUse: 'LEVERAGE' as never } });
    expect(roundTrip(badSettings).ok).toBe(false);
  });

  it('ファイル名', () => {
    expect(backupFileName(new Date(2026, 10, 28))).toBe('torkorira-machine-20261128.json');
  });
});
