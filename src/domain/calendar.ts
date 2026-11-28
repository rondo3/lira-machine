// 期間・進み具合・入金の見積もり。

export interface YearMonth {
  year: number;
  /** 1〜12 */
  month: number;
}

export const PLAN_MONTHS = 120;

const ymIndex = (ym: YearMonth) => ym.year * 12 + ym.month - 1;

/** 開始月を1ヶ月目として、today が何ヶ月目か(開始前は0、完成後は planMonths で止まる) */
export function monthNumber(start: YearMonth, today: Date, planMonths = PLAN_MONTHS): number {
  const n = today.getFullYear() * 12 + today.getMonth() - ymIndex(start) + 1;
  return Math.max(0, Math.min(planMonths, n));
}

/** 積立が終わったか(最終月の翌月以降) */
export function isCompleted(start: YearMonth, today: Date, planMonths = PLAN_MONTHS): boolean {
  return today.getFullYear() * 12 + today.getMonth() - ymIndex(start) + 1 > planMonths;
}

/** 今月を含めて、最終月まで残り何ヶ月か */
export function monthsRemaining(start: YearMonth, today: Date, planMonths = PLAN_MONTHS): number {
  const n = today.getFullYear() * 12 + today.getMonth() - ymIndex(start) + 1;
  if (n < 1) return planMonths;
  return Math.max(0, planMonths - n + 1);
}

/** はじめて何年目か(1ヶ月目〜12ヶ月目が1年目)。開始前は0 */
export function yearNumber(monthNo: number): number {
  return monthNo <= 0 ? 0 : Math.floor((monthNo - 1) / 12) + 1;
}

/** from〜to(両端を含む)の平日の数。祝日は数えないので、実際の営業日より少し多くなる */
export function countWeekdays(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  if (b < a) return 0;
  const days = Math.round((b.getTime() - a.getTime()) / 86400000) + 1;
  const full = Math.floor(days / 7);
  let n = full * 5;
  const startDow = a.getDay();
  for (let i = 0; i < days % 7; i++) {
    const dow = (startDow + i) % 7;
    if (dow !== 0 && dow !== 6) n++;
  }
  return n;
}

/**
 * らくつむ(毎営業日)の入金合計の見積もり。
 * 開始月の1日から、今日(または最終月の末日)までの平日数 × 1日の積立額。
 */
export function estimateDeposit(
  start: YearMonth,
  today: Date,
  daily: number,
  planMonths = PLAN_MONTHS,
): number {
  const from = new Date(start.year, start.month - 1, 1);
  const planEnd = new Date(start.year, start.month - 1 + planMonths, 0);
  const to = today < planEnd ? today : planEnd;
  return countWeekdays(from, to) * daily;
}
