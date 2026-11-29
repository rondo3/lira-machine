export const num = (n: number) => Math.round(n).toLocaleString('ja-JP');
export const yen = (n: number) => `${num(n)}円`;
export const signedYen = (n: number) => `${Math.round(n) > 0 ? '+' : ''}${num(n)}円`;
export const pct = (r: number, digits = 1) => `${(r * 100).toFixed(digits)}%`;

/** YYYY-MM-DD(端末の日付) */
export function isoDate(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function parseIsoDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** 「2026年1月1日」 */
export function longDate(s: string): string {
  const d = parseIsoDate(s);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 「11月28日」 */
export function shortDate(s: string): string {
  const d = parseIsoDate(s);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}
