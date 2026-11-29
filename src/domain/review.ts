// 年1回の点検(CLAUDE.md 9章)。
// 表示するのは「目安」との比較結果だけ。売買をすすめる言葉は使わない。

import { swapYield } from './basics';

export interface ReviewCheckInput {
  price: number;
  sw10k: number;
  /** 「休む目安」の年利(初期値 0.15) */
  minYield?: number;
}

export interface ReviewCheckResult {
  yield: number;
  /** スワップの年利が目安を下回っている */
  belowMinYield: boolean;
  /** スワップがマイナス(支払い)になっている */
  negativeSwap: boolean;
  /** 画面に出す短い文 */
  messages: string[];
}

export function checkReview(r: ReviewCheckInput): ReviewCheckResult {
  const minYield = r.minYield ?? 0.15;
  const y = swapYield(r.sw10k, r.price);
  const negativeSwap = r.sw10k < 0;
  const belowMinYield = !negativeSwap && y < minYield;
  const messages: string[] = [];
  if (negativeSwap) {
    messages.push('スワップがマイナスです。ルールでは「新しく買うのを止める」目安にあたります。');
  } else if (belowMinYield) {
    messages.push(
      `スワップの年利が${(minYield * 100).toFixed(0)}%を下回っています。ルールでは「新しく買うのを休む」目安にあたります。`,
    );
  } else {
    messages.push(`スワップの年利は${(minYield * 100).toFixed(0)}%以上です。目安の範囲内です。`);
  }
  messages.push('トルコの政策(インフレ中の利下げが続いていないか)は、ご自身で確かめてください。');
  messages.push('少し値下がりしただけ、見立てが少し悪くなっただけでは、やめないという考え方です。');
  return { yield: y, belowMinYield, negativeSwap, messages };
}

/** 持っている全部の1日分のスワップから、1万通貨あたりのスワップ(円/日)を出す */
export function sw10kFromDaily(daySwap: number, units: number): number | null {
  if (!(units > 0) || !Number.isFinite(daySwap)) return null;
  return (daySwap / units) * 10000;
}

// ---------------------------------------------------------------
// AIに送る文章(最小限。開始日から◯年後どうなるかを聞く。初期値は10年後)
// ---------------------------------------------------------------

/** AIに聞ける年数の候補 */
export const OUTLOOK_YEARS = [1, 2, 3, 5, 10, 15, 20] as const;

export interface MyNumbers {
  /** 例:「2026年1月1日」 */
  startDate: string;
  /** 何年後を聞くか(開始日から) */
  years: number;
  /** 聞く日。例:「2035年12月31日」 */
  targetDate: string;
  /** 積立の最終日(開始から10年)。例:「2035年12月31日」 */
  planEndDate: string;
  /** 始めた日を1日目として、今日が何日目か */
  dayNo: number;
  /** 例:「毎月 10,000円」 */
  buyRule: string;
  /** 10年間の入金の合計(ルールどおりなら) */
  planTotal: number;
  /** 今日までの入金の合計(見積もり) */
  deposit: number;
  units: number;
  swapTotal: number;
  /** 持っている全部の1日分のスワップ(なければ null) */
  daySwap: number | null;
  /** レート(なければ null) */
  price: number | null;
  /** 例:「11月29日」 */
  asOf: string;
}

const fmt = (n: number) => Math.round(n).toLocaleString('ja-JP');

export function myNumbersText(n: MyNumbers): string {
  const lines = [
    `・始めた日:${n.startDate}(今日で${fmt(n.dayNo)}日目)`,
    `・積立:${n.buyRule}・レバレッジ1倍(10年で約${fmt(n.planTotal)}円)`,
    `・入金の合計:約${fmt(n.deposit)}円`,
    `・持っている量:${fmt(n.units)}通貨`,
    `・スワップの合計:${fmt(n.swapTotal)}円`,
  ];
  if (n.daySwap != null) lines.push(`・1日のスワップ:${fmt(n.daySwap)}円`);
  if (n.price != null) lines.push(`・レート:${n.price}円`);
  return `${lines.join('\n')}\n(${n.asOf}時点)`;
}

/** AIに送る文章。売買の判断は求めず、このまま続けた場合の◯年後の予想だけを聞く */
export function buildAiPrompt(n: MyNumbers): string {
  const after = n.years > 10 ? `\n積立は${n.planEndDate}(10年)で終わり、その後は買い足さずに持ち続けます。` : '';
  return `トルコリラ円を積み立てています。最新のレート・スワップ・トルコの金利とインフレの見通しを調べて、このまま続けた場合の${n.targetDate}(開始から${n.years}年後)の予想を教えてください。${after}
・レート/持っている量/評価額/スワップの合計/月額スワップ
・全部売った場合の手元(税金は考えない)と、入金の合計との差
最後に、予想に使った見立てを数字で示してください。
①リラが大きく下がる期間(今から何年)と、その間の年間下落率 ②その後の年間下落率 ③${planEndYear(n)}年ごろのスワップ利回り(年%)
情報源と日付も示してください。

${myNumbersText(n)}`;
}

/** 「2035年12月31日」→ 2035 */
function planEndYear(n: MyNumbers): string {
  return n.planEndDate.split('年')[0];
}

