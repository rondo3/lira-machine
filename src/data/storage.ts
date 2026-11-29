// 端末内(localStorage)への保存と読み込み。氏名・口座番号などは保存しない。

import type { CheckinRecord, Frequency, ReviewRecord, SwapUse } from '../domain';
import { CURRENT_EDITION } from './assumptions';

export interface Settings {
  /** 始めた日(YYYY-MM-DD) */
  startDate: string;
  /** らくつむの積立の頻度 */
  frequency: Frequency;
  /** 1回の積立額(円) */
  amount: number;
  swapUse: SwapUse;
  taxPct: number;
  /** 「急落」とみなす前回比の下落率(%) */
  dropThresholdPct: number;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isIsoDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** 始めた日を Date にする */
export function startOf(s: Settings): Date {
  const [y, m, d] = s.startDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * 保存されていた設定や控えのファイルの設定を確かめて、今の形にそろえる。
 * 古い形({start:{year,month}, daily})は「その月の1日に始めた・毎営業日」として引き継ぐ。
 */
export function normalizeSettings(v: unknown): Settings | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Record<string, unknown>;
  let startDate: string | null = null;
  let frequency: Frequency | null = null;
  let amount: number | null = null;

  if (isIsoDate(s.startDate)) {
    startDate = s.startDate;
    frequency = s.frequency === 'daily' || s.frequency === 'weekly' || s.frequency === 'monthly' ? s.frequency : null;
    amount = isNum(s.amount) ? s.amount : null;
  } else if (s.start && typeof s.start === 'object') {
    const st = s.start as Record<string, unknown>;
    if (isNum(st.year) && isNum(st.month) && st.month >= 1 && st.month <= 12) {
      startDate = `${st.year}-${String(st.month).padStart(2, '0')}-01`;
      frequency = 'daily';
      amount = isNum(s.daily) ? s.daily : null;
    }
  }
  if (!startDate || !frequency || amount == null || amount <= 0) return null;
  const year = Number(startDate.slice(0, 4));
  if (year < 2000 || year > 2100) return null;
  if (s.swapUse !== 'KEEP' && s.swapUse !== 'FUND') return null;
  if (!isNum(s.taxPct) || s.taxPct < 0 || s.taxPct >= 100) return null;
  const drop = isNum(s.dropThresholdPct) && s.dropThresholdPct > 0 ? s.dropThresholdPct : 10;
  return { startDate, frequency, amount, swapUse: s.swapUse, taxPct: s.taxPct, dropThresholdPct: drop };
}

export interface StoredRecord extends CheckinRecord {
  price: number;
  /** 1万通貨あたり買いスワップ(円/日) */
  sw10k: number;
  /** 入金の合計(手入力で上書きしたときだけ) */
  cost?: number;
  /** FUND のとき:自分で入れたお金(手入力で上書きしたときだけ) */
  own?: number;
}

export type PolicyView = 'calm' | 'rough' | 'unknown';

/** 年1回の点検の記録(その時の数字)。結論はアプリでは記録しない */
export interface StoredReview extends ReviewRecord {
  /** YYYY-MM-DD */
  date: string;
  price: number;
  /** 1万通貨あたり(1日分のスワップと持っている量から計算) */
  sw10k: number;
  units: number;
  swapTotal: number;
  /** 持っている全部の1日分のスワップ */
  daySwap?: number;
  /** トルコの政策についての、ユーザー自身の見方(任意) */
  policy?: PolicyView;
  memo?: string;
}

export interface AppData {
  version: 1;
  disclaimerAccepted: boolean;
  settings: Settings | null;
  records: StoredRecord[];
  reviews: StoredReview[];
  /** 最後にアプリを開いた日時(ISO) */
  lastVisit: string | null;
  /** 最後に控えのファイルを書き出した日時(ISO) */
  lastExport?: string;
}

const KEY = 'lira-machine:v1';

export function defaultSettings(today = new Date()): Settings {
  const p = (n: number) => String(n).padStart(2, '0');
  return {
    startDate: `${today.getFullYear()}-${p(today.getMonth() + 1)}-${p(today.getDate())}`,
    frequency: 'monthly',
    amount: 10000,
    swapUse: 'KEEP',
    taxPct: CURRENT_EDITION.taxRatePct,
    dropThresholdPct: 10,
  };
}

export function emptyData(): AppData {
  return { version: 1, disclaimerAccepted: false, settings: null, records: [], reviews: [], lastVisit: null };
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyData();
    const d = JSON.parse(raw) as AppData;
    if (d?.version !== 1) return emptyData();
    return { ...emptyData(), ...d, settings: d.settings ? normalizeSettings(d.settings) : null };
  } catch {
    return emptyData();
  }
}

export function saveData(d: AppData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    // 保存できない環境(プライベートモードなど)では、開いている間だけ使える
  }
}

export function sortedRecords(records: StoredRecord[]): StoredRecord[] {
  return [...records].sort((a, b) => a.date.localeCompare(b.date));
}

export function latestRecord(records: StoredRecord[]): StoredRecord | null {
  const s = sortedRecords(records);
  return s.length ? s[s.length - 1] : null;
}

/** 同じ年の点検は上書きする(新しい年が上) */
export function upsertReview(reviews: StoredReview[], r: StoredReview): StoredReview[] {
  return [...reviews.filter((x) => x.year !== r.year), r].sort((a, b) => b.year - a.year);
}

/** 同じ日の記録は上書きする */
export function upsertRecord(records: StoredRecord[], r: StoredRecord): StoredRecord[] {
  return sortedRecords([...records.filter((x) => x.date !== r.date), r]);
}
