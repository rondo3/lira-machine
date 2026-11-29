// 端末内(localStorage)への保存と読み込み。氏名・口座番号などは保存しない。

import type { Frequency } from '../domain';
import { CURRENT_EDITION } from './assumptions';

export interface Settings {
  /** 始めた日(YYYY-MM-DD) */
  startDate: string;
  /** らくつむの積立の頻度 */
  frequency: Frequency;
  /** 1回の積立額(円) */
  amount: number;
  /** 何年で完成にするか(初期値10年) */
  planYears: number;
}

/** 完成までの年数の候補 */
export const PLAN_YEAR_CHOICES = [1, 2, 3, 5, 10, 15, 20] as const;

/** 完成までの月数 */
export function planMonthsOf(s: Settings): number {
  return s.planYears * 12;
}

/** 木の様子の記録(らくつむのアプリの数字を写したもの) */
export interface StoredRecord {
  /** YYYY-MM-DD */
  date: string;
  /** 持っている量(通貨) */
  units: number;
  /** スワップの合計(受け取り済みも含む) */
  swapTotal: number;
  price: number;
  /** 1万通貨あたり買いスワップ(円/日) */
  sw10k: number;
  /** 入金の合計(手入力で上書きしたときだけ) */
  cost?: number;
}

/** 見通しで使う「AIの見立て」。AI点検で出してもらった数字を、ユーザーが入れる */
export interface AiView {
  /** リラの1年あたりの下落率(%)。上がる見立てならマイナス */
  declinePct: number;
  /** 積立が終わるころのスワップ利回り(年%) */
  swapEndPct: number;
  /** いつ入れた数字か(YYYY-MM-DD)。年度版のままなら null */
  asOf: string | null;
}

export interface AppData {
  version: 1;
  disclaimerAccepted: boolean;
  settings: Settings | null;
  records: StoredRecord[];
  /** AIの見立て(入れていなければ年度版を使う) */
  aiView?: AiView;
  /** 最後にアプリを開いた日時(ISO) */
  lastVisit: string | null;
}

const KEY = 'lira-machine:v1';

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
 * 以前あった項目(スワップの使い方・税率など)は読み捨てる。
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
  const planYears = PLAN_YEAR_CHOICES.find((y) => y === s.planYears) ?? 10;
  return { startDate, frequency, amount, planYears };
}

/**
 * 「最初の◯年は年a%、その後は年b%」の下がり方を、10年でならした1年あたりの下落率(%)にする。
 * (例:2年18%→12% は、10年でならすと年約13.2%)
 */
export function averageDeclinePct(dep1Years: number, dep1Pct: number, dep2Pct: number): number {
  const n1 = Math.max(0, Math.min(10, dep1Years));
  const f = Math.pow(1 - dep1Pct / 100, n1) * Math.pow(1 - dep2Pct / 100, 10 - n1);
  return Math.round((1 - Math.pow(f, 1 / 10)) * 1000) / 10;
}

/** 年度版の見立て(まだ自分で入れていないとき) */
export function editionAiView(): AiView {
  const a = CURRENT_EDITION.ai;
  return { declinePct: averageDeclinePct(a.dep1Years, a.dep1Pct, a.dep2Pct), swapEndPct: a.swapEndPct, asOf: null };
}

/**
 * 見立ての数字を確かめる(おかしな値なら null)。
 * 以前の4項目の形(期間・その間の下落率・その後の下落率・利回り)は、ならした下落率にして引き継ぐ。
 */
export function normalizeAiView(v: unknown): AiView | null {
  if (!v || typeof v !== 'object') return null;
  const a = v as Record<string, unknown>;
  const pctOk = (x: unknown): x is number => isNum(x) && x > -100 && x < 95;
  let declinePct: number | null = pctOk(a.declinePct) ? a.declinePct : null;
  if (declinePct == null && isNum(a.dep1Years) && pctOk(a.dep1Pct) && pctOk(a.dep2Pct)) {
    declinePct = averageDeclinePct(a.dep1Years, a.dep1Pct, a.dep2Pct);
  }
  if (declinePct == null) return null;
  if (!isNum(a.swapEndPct) || a.swapEndPct < -50 || a.swapEndPct > 100) return null;
  return { declinePct, swapEndPct: a.swapEndPct, asOf: isIsoDate(a.asOf) ? a.asOf : null };
}

export function defaultSettings(today = new Date()): Settings {
  const p = (n: number) => String(n).padStart(2, '0');
  return {
    startDate: `${today.getFullYear()}-${p(today.getMonth() + 1)}-${p(today.getDate())}`,
    frequency: 'monthly',
    amount: 10000,
    planYears: 10,
  };
}

export function emptyData(): AppData {
  return { version: 1, disclaimerAccepted: false, settings: null, records: [], lastVisit: null };
}

/** 保存されたデータを読む。以前の版の項目(点検の記録・控えの日付など)は読み捨てる */
export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyData();
    const d = JSON.parse(raw) as Partial<AppData> & { version?: number };
    if (d?.version !== 1) return emptyData();
    const view = d.aiView ? normalizeAiView(d.aiView) : null;
    return {
      version: 1,
      disclaimerAccepted: d.disclaimerAccepted === true,
      settings: d.settings ? normalizeSettings(d.settings) : null,
      records: Array.isArray(d.records) ? d.records : [],
      lastVisit: typeof d.lastVisit === 'string' ? d.lastVisit : null,
      ...(view ? { aiView: view } : {}),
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

export function latestRecord(records: StoredRecord[]): StoredRecord | null {
  let last: StoredRecord | null = null;
  for (const r of records) if (!last || r.date > last.date) last = r;
  return last;
}

/** 同じ日の記録は上書きする(古い日が先) */
export function upsertRecord(records: StoredRecord[], r: StoredRecord): StoredRecord[] {
  return [...records.filter((x) => x.date !== r.date), r].sort((a, b) => a.date.localeCompare(b.date));
}
