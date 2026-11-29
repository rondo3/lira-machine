// AIで点検(CLAUDE.md 15.2)。AIに先の予想を聞く短い文章を作る。売買をすすめる言葉は使わない。

/** 持っている全部の1日分のスワップから、1万通貨あたりのスワップ(円/日)を出す */
export function sw10kFromDaily(daySwap: number, units: number): number | null {
  if (!(units > 0) || !Number.isFinite(daySwap)) return null;
  return (daySwap / units) * 10000;
}

// ---------------------------------------------------------------
// AIに送る文章(最小限。開始日から◯年後どうなるかを聞く。初期値は完成の年数)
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
  /** 何年で完成にするか(設定) */
  planYears: number;
  /** 積立の最終日(完成の日)。例:「2035年12月31日」 */
  planEndDate: string;
  /** 始めた日を1日目として、今日が何日目か */
  dayNo: number;
  /** 例:「毎月 10,000円」 */
  buyRule: string;
  /** 完成までの入金の合計(ルールどおりなら) */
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
    `・積立:${n.buyRule}・レバレッジ1倍(${n.planYears}年で約${fmt(n.planTotal)}円)`,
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
  const after =
    n.years > n.planYears ? `\n積立は${n.planEndDate}(${n.planYears}年)で終わり、その後は買い足さずに持ち続けます。` : '';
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

