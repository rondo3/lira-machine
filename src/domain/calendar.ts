// 期間・進み具合・入金の見積もり。始めた「日付」から数える。

import { BIZ_DAYS_PER_MONTH } from './basics';

export interface YearMonth {
  year: number;
  /** 1〜12 */
  month: number;
}

export type Frequency = 'daily' | 'weekly' | 'monthly';

export const PLAN_MONTHS = 120;

const DAY = 86400000;

/** 時刻を落として、その日の0時にする */
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** n ヶ月後の同じ日(その月にない日は月末にそろえる。例:1/31 の1ヶ月後は 2/28) */
export function addMonths(d: Date, n: number): Date {
  const y = d.getFullYear();
  const m = d.getMonth() + n;
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(d.getDate(), last));
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** 始めた日を1日目として、today が何日目か(始める前は0) */
export function dayNumber(start: Date, today: Date): number {
  const diff = Math.round((startOfDay(today).getTime() - startOfDay(start).getTime()) / DAY);
  return diff < 0 ? 0 : diff + 1;
}

/** start から today までに、何回「nヶ月後の同じ日」を迎えたか(start当日を含む) */
function monthsPassed(start: Date, today: Date, cap: number): number {
  const s = startOfDay(start);
  const t = startOfDay(today);
  if (t < s) return 0;
  let k = (t.getFullYear() - s.getFullYear()) * 12 + (t.getMonth() - s.getMonth());
  if (addMonths(s, k) > t) k -= 1;
  return Math.min(cap, k + 1);
}

/** 始めた日から数えて、today が何ヶ月目か(始める前は0、完成後は planMonths で止まる) */
export function monthNumber(start: Date, today: Date, planMonths = PLAN_MONTHS): number {
  return monthsPassed(start, today, planMonths);
}

/** 積立の最終日(始めた日の planMonths ヶ月後の前日) */
export function planEndDate(start: Date, planMonths = PLAN_MONTHS): Date {
  return addDays(addMonths(startOfDay(start), planMonths), -1);
}

/** 積立期間が終わったか */
export function isCompleted(start: Date, today: Date, planMonths = PLAN_MONTHS): boolean {
  return startOfDay(today) > planEndDate(start, planMonths);
}

/** 今の月(何ヶ月目)を含めて、最終月まで残り何ヶ月か */
export function monthsRemaining(start: Date, today: Date, planMonths = PLAN_MONTHS): number {
  const n = monthNumber(start, today, planMonths);
  if (n < 1) return planMonths;
  if (isCompleted(start, today, planMonths)) return 0;
  return planMonths - n + 1;
}

/** はじめて何年目か(1ヶ月目〜12ヶ月目が1年目)。始める前は0 */
export function yearNumber(monthNo: number): number {
  return monthNo <= 0 ? 0 : Math.floor((monthNo - 1) / 12) + 1;
}

/** from〜to(両端を含む)の平日の数。祝日は数えないので、実際の営業日より少し多くなる */
export function countWeekdays(from: Date, to: Date): number {
  const a = startOfDay(from);
  const b = startOfDay(to);
  if (b < a) return 0;
  const days = Math.round((b.getTime() - a.getTime()) / DAY) + 1;
  let n = Math.floor(days / 7) * 5;
  const startDow = a.getDay();
  for (let i = 0; i < days % 7; i++) {
    const dow = (startDow + i) % 7;
    if (dow !== 0 && dow !== 6) n++;
  }
  return n;
}

/**
 * start〜until(両端を含む)に、積立が何回あったかの見積もり。
 * 毎日:平日の数/毎週:始めた日から7日ごと/毎月:始めた日と同じ日付ごと。
 */
export function countPurchases(start: Date, until: Date, frequency: Frequency, planMonths = PLAN_MONTHS): number {
  const end = planEndDate(start, planMonths);
  const to = startOfDay(until) < end ? startOfDay(until) : end;
  const s = startOfDay(start);
  if (to < s) return 0;
  if (frequency === 'daily') return countWeekdays(s, to);
  if (frequency === 'weekly') return Math.floor(Math.round((to.getTime() - s.getTime()) / DAY) / 7) + 1;
  return monthsPassed(s, to, planMonths);
}

/** 入金の合計の見積もり(積立の回数 × 1回の積立額) */
export function estimateDeposit(
  start: Date,
  today: Date,
  frequency: Frequency,
  amount: number,
  planMonths = PLAN_MONTHS,
): number {
  return countPurchases(start, today, frequency, planMonths) * amount;
}

/** 1ヶ月あたりの積立額の目安 */
export function monthlyAmount(frequency: Frequency, amount: number): number {
  if (frequency === 'daily') return amount * BIZ_DAYS_PER_MONTH;
  if (frequency === 'weekly') return (amount * 52) / 12;
  return amount;
}

/** 「毎月 10,000円」のような説明 */
export function frequencyLabel(frequency: Frequency, amount: number): string {
  const yen = `${Math.round(amount).toLocaleString('ja-JP')}円`;
  if (frequency === 'daily') return `毎営業日 ${yen}`;
  if (frequency === 'weekly') return `毎週 ${yen}`;
  return `毎月 ${yen}`;
}
