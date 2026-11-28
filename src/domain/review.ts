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

export const AI_PROMPT_TEMPLATE = `あなたは「トルコリラマシーン」の年1回の点検係です。添付スライドのルールに従って、次を確認してください。
① 最新の情報を調べる:トルコリラ円のレート/私の口座の1万通貨あたり買いスワップ(円/日)/トルコの政策金利とインフレ率と今後の見通し
② スワップの年利=スワップ×365÷(レート×1万)。15%未満なら「新しく買うのを休む」
③ スワップがマイナスなら「新しく買うのを止める」
④ インフレ中に利下げを続けるなど、荒れた政策に戻っていないか判断する
⑤ 私の4つの数字(はじめて何年目か・1回の積立額・持っている量・スワップの合計)を聞いて、入金の合計を期間と積立額から見積もり、全部売った場合の手元(税引き後)と入金との差を計算する
⑥ 結論を「続ける・休む・見直す」から1つ選び、理由を3行で
⑦ AIの見立て(リラの年間下落率と、最終年のスワップ利回り)を最新の予想で更新する
注意:値下がりだけを理由にやめないこと。情報源と日付を示すこと。最終判断は私がします。`;

export interface MyNumbers {
  yearNo: number;
  /** 例:「毎営業日460円(月約1万円)」 */
  buyRule: string;
  units: number;
  swapTotal: number;
}

const fmt = (n: number) => Math.round(n).toLocaleString('ja-JP');

/** AIに送る文章(テンプレート+自分の4つの数字) */
export function buildAiPrompt(n: MyNumbers): string {
  return `${AI_PROMPT_TEMPLATE}

【私の4つの数字】
・はじめて何年目か:${n.yearNo}年目
・1回の積立額:${n.buyRule}
・持っている量:${fmt(n.units)}通貨
・スワップの合計(受け取り済み分も含む):${fmt(n.swapTotal)}円`;
}
