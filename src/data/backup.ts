// データの書き出し(控えのファイル)と読み込み。
// 読み込むファイルは信用せず、知っている項目だけを取り出して確かめる。

import type { AppData, PolicyView, Settings, StoredRecord, StoredReview } from './storage';

export const BACKUP_APP = 'lira-machine';

export interface BackupFile {
  app: typeof BACKUP_APP;
  exportedAt: string;
  data: AppData;
}

export function makeBackup(data: AppData, now = new Date()): BackupFile {
  return { app: BACKUP_APP, exportedAt: now.toISOString(), data };
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `torkorira-machine-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}.json`;
}

export type ParseResult = { ok: true; data: AppData; exportedAt: string | null } | { ok: false; error: string };

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

function parseSettings(v: unknown): Settings | null {
  const s = obj(v);
  const start = obj(s?.start);
  if (!s || !start) return null;
  const { year, month } = start;
  if (!isNum(year) || !isNum(month) || month < 1 || month > 12 || year < 2000 || year > 2100) return null;
  if (!isNum(s.daily) || s.daily <= 0) return null;
  if (s.swapUse !== 'KEEP' && s.swapUse !== 'FUND') return null;
  if (!isNum(s.taxPct) || s.taxPct < 0 || s.taxPct >= 100) return null;
  const drop = isNum(s.dropThresholdPct) && s.dropThresholdPct > 0 ? s.dropThresholdPct : 10;
  return { start: { year, month }, daily: s.daily, swapUse: s.swapUse, taxPct: s.taxPct, dropThresholdPct: drop };
}

function parseRecord(v: unknown): StoredRecord | null {
  const r = obj(v);
  if (!r || !isDate(r.date) || !isNum(r.units) || !isNum(r.swapTotal) || !isNum(r.price) || !isNum(r.sw10k)) return null;
  if (r.units < 0 || r.price <= 0) return null;
  return {
    date: r.date,
    units: r.units,
    swapTotal: r.swapTotal,
    price: r.price,
    sw10k: r.sw10k,
    ...(isNum(r.cost) && r.cost > 0 ? { cost: r.cost } : {}),
    ...(isNum(r.own) && r.own > 0 ? { own: r.own } : {}),
  };
}

const DECISIONS = ['continue', 'pause', 'rethink'] as const;
const POLICIES: PolicyView[] = ['calm', 'rough', 'unknown'];

function parseReview(v: unknown): StoredReview | null {
  const r = obj(v);
  if (!r || !isNum(r.year) || !isDate(r.date) || !isNum(r.price) || !isNum(r.sw10k) || !isNum(r.units) || !isNum(r.swapTotal)) return null;
  const decision = DECISIONS.find((d) => d === r.decision);
  const policy = POLICIES.find((p) => p === r.policy);
  if (!decision || !policy) return null;
  return {
    year: r.year,
    date: r.date,
    decision,
    policy,
    price: r.price,
    sw10k: r.sw10k,
    units: r.units,
    swapTotal: r.swapTotal,
    ...(typeof r.memo === 'string' && r.memo.trim() ? { memo: r.memo.slice(0, 2000) } : {}),
  };
}

export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'ファイルの形式が正しくありません(JSONではありません)。' };
  }
  const top = obj(raw);
  if (!top || top.app !== BACKUP_APP) {
    return { ok: false, error: 'このアプリで書き出したファイルではないようです。' };
  }
  const d = obj(top.data);
  if (!d || d.version !== 1) return { ok: false, error: 'このファイルの版には対応していません。' };
  const settings = parseSettings(d.settings);
  if (!settings) return { ok: false, error: '設定の内容が読み取れませんでした。' };
  if (!Array.isArray(d.records) || !Array.isArray(d.reviews)) {
    return { ok: false, error: '記録の内容が読み取れませんでした。' };
  }
  const records = d.records.map(parseRecord);
  const reviews = d.reviews.map(parseReview);
  if (records.some((r) => !r) || reviews.some((r) => !r)) {
    return { ok: false, error: '読み取れない記録がありました。ファイルが壊れているかもしれません。' };
  }
  return {
    ok: true,
    exportedAt: typeof top.exportedAt === 'string' ? top.exportedAt : null,
    data: {
      version: 1,
      disclaimerAccepted: d.disclaimerAccepted === true,
      settings,
      records: (records as StoredRecord[]).sort((a, b) => a.date.localeCompare(b.date)),
      reviews: (reviews as StoredReview[]).sort((a, b) => b.year - a.year),
      lastVisit: typeof d.lastVisit === 'string' ? d.lastVisit : null,
      ...(typeof d.lastExport === 'string' ? { lastExport: d.lastExport } : {}),
    },
  };
}

/** ブラウザでファイルとして保存する */
export function downloadBackup(data: AppData, now = new Date()): void {
  const blob = new Blob([JSON.stringify(makeBackup(data, now), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = backupFileName(now);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
