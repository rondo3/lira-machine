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
  /** スワップの使い方(「受け取って貯める」だけ) */
  swapUse: SwapUse;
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
  // スワップの使い方は「受け取って貯める」だけ。税金は考えない(2026-11-29 決定)。古い項目(税率など)は読み捨てる
  return { startDate, frequency, amount, swapUse: 'KEEP' };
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

/** 見通しで使う「AIの見立て」。AI点検で出してもらった数字を、ユーザーが入れる */
export interface AiView {
  /** リラが大きく下がる期間(今から何年) */
  dep1Years: number;
  /** その間の年間下落率(%) */
  dep1Pct: number;
  /** その後の年間下落率(%) */
  dep2Pct: number;
  /** 積立が終わるころのスワップ利回り(年%) */
  swapEndPct: number;
  /** いつ入れた数字か(YYYY-MM-DD)。年度版のままなら null */
  asOf: string | null;
}

/** 年度版の見立て(まだ自分で入れていないとき) */
export function editionAiView(): AiView {
  const a = CURRENT_EDITION.ai;
  return { dep1Years: a.dep1Years, dep1Pct: a.dep1Pct, dep2Pct: a.dep2Pct, swapEndPct: a.swapEndPct, asOf: null };
}

/** 見立ての数字を確かめる(おかしな値なら null) */
export function normalizeAiView(v: unknown): AiView | null {
  if (!v || typeof v !== 'object') return null;
  const a = v as Record<string, unknown>;
  const pctOk = (x: unknown): x is number => isNum(x) && x > -100 && x < 95;
  if (!isNum(a.dep1Years) || a.dep1Years < 0 || a.dep1Years > 10) return null;
  if (!pctOk(a.dep1Pct) || !pctOk(a.dep2Pct)) return null;
  if (!isNum(a.swapEndPct) || a.swapEndPct < -50 || a.swapEndPct > 100) return null;
  return {
    dep1Years: Math.round(a.dep1Years),
    dep1Pct: a.dep1Pct,
    dep2Pct: a.dep2Pct,
    swapEndPct: a.swapEndPct,
    asOf: isIsoDate(a.asOf) ? a.asOf : null,
  };
}

export interface AppData {
  version: 1;
  /** AIの見立て(入れていなければ年度版を使う) */
  aiView?: AiView;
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
    const aiView = d.aiView ? normalizeAiView(d.aiView) : null;
    const { aiView: _drop, ...rest } = d;
    void _drop;
    return {
      ...emptyData(),
      ...rest,
      settings: d.settings ? normalizeSettings(d.settings) : null,
      ...(aiView ? { aiView } : {}),
    };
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

/** 同じ日の点検は上書きする(新しい日が上)。点検は毎日でもよい */
export function upsertReview(reviews: StoredReview[], r: StoredReview): StoredReview[] {
  return [...reviews.filter((x) => x.date !== r.date), r].sort((a, b) => b.date.localeCompare(a.date));
}

/** 同じ日の記録は上書きする */
export function upsertRecord(records: StoredRecord[], r: StoredRecord): StoredRecord[] {
  return sortedRecords([...records.filter((x) => x.date !== r.date), r]);
}
