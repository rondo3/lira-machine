// 端末内(localStorage)への保存と読み込み。氏名・口座番号などは保存しない。

import type { CheckinRecord, ReviewRecord, SwapUse, YearMonth } from '../domain';
import { BIZ_DAYS_PER_MONTH } from '../domain';
import { CURRENT_EDITION } from './assumptions';

export interface Settings {
  start: YearMonth;
  /** らくつむの1営業日あたりの積立額(円) */
  daily: number;
  swapUse: SwapUse;
  taxPct: number;
  /** 「急落」とみなす前回比の下落率(%) */
  dropThresholdPct: number;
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

/** 年1回の点検の記録。結論はユーザーが自分で選ぶ */
export interface StoredReview extends ReviewRecord {
  /** YYYY-MM-DD */
  date: string;
  price: number;
  sw10k: number;
  units: number;
  swapTotal: number;
  /** トルコの政策についての、ユーザー自身の見方 */
  policy: PolicyView;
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
  return {
    start: { year: today.getFullYear(), month: today.getMonth() + 1 },
    daily: Math.round(10000 / BIZ_DAYS_PER_MONTH), // 月約1万円 → 460円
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
    return { ...emptyData(), ...d };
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
