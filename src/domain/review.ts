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

/** 資料(トルコリラマシーン入門)の趣旨。資料を添付しなくても、AIがしくみとルールを分かるようにする */
export interface MachineAssumptions {
  /** 年度版の名前(例:2026年度版) */
  label: string;
  dep1Pct: number;
  dep1Years: number;
  dep2Pct: number;
  swapNowPct: number;
  swapEndPct: number;
  minYieldPct: number;
}

export function machineSummary(a: MachineAssumptions): string {
  return `【トルコリラマシーンのしくみとルール(資料「トルコリラマシーン入門」の要点)】
・目的:60代の「上乗せのおこづかい」をつくる仕組み。公的年金・新NISAなど老後の土台ができている人が、失っても困らないお金で楽しむもので、年金の代わり(老後資金の柱)ではない。
・やり方:毎月約1万円を、外為どっとコム「らくらくFX積立(らくつむ)」で、トルコリラ/円にレバレッジ1倍(お金を借りない)で自動積立する。期間は10年(120ヶ月)。
・ルールは2つだけ:①毎月1万円・レバレッジ1倍で積み立てる(増やさない、休まない)。②お値段は最大120万円(0円になっても受け入れられるお金だけでやる)。
・考え方:小さなマシーン(1万円分)を毎月1台ずつ、120台集めて大きなマシーンにする。毎日のスワップ(金利差)で「実質のお値段=入金−累計スワップ」が下がっていく。毎月同じ額で買う(ドルコスト平均法)。
・見るもの:値段の上がり下がりより、増えていくリラの数とスワップ。
・リスク:元本保証はない/リラ安で本体が目減りし、同じ通貨数から出るスワップも減る(性能が年々落ちる)/利下げでスワップが減る/政治の混乱などで急落することがある/トルコ一国に集中/利益に約20%の税金がかかり、非課税枠はない。
・AIの見立て(${a.label}・中心値):リラの下落は最初の${a.dep1Years}年が年${a.dep1Pct}%、その後は年${a.dep2Pct}%。スワップの利回りは利下げで今の約${a.swapNowPct}%から${a.swapEndPct}%へ下がる。現実的には10年でほぼトントン(全部売った手元≒入金)。リラ安がゆるやかになる時はスワップも減り、この2つはセットで起きやすい。
・年1回(毎年1月)の点検の目安:スワップの年利が${a.minYieldPct}%未満なら「新しく買うのを休む」。スワップがマイナスなら「新しく買うのを止める」。インフレ中に利下げを続けるなど荒れた政策に戻ったら「見直す」。少し値下がりしただけ・見立てが少し悪くなっただけでは、やめない。
・人とAIの役割:判断と安心を支えるのはAI、決めるのは人。`;
}

export const AI_PROMPT_TEMPLATE = `あなたは「トルコリラマシーン」の年1回の点検係です。上の【しくみとルール】に従って、次を確認してください。
① 最新の情報を調べる:トルコリラ円のレート/私の口座の1万通貨あたり買いスワップ(円/日)/トルコの政策金利とインフレ率と今後の見通し
② スワップの年利=スワップ×365÷(レート×1万)。15%未満なら「新しく買うのを休む」
③ スワップがマイナスなら「新しく買うのを止める」
④ インフレ中に利下げを続けるなど、荒れた政策に戻っていないか判断する
⑤ 下の【私の数字】(始めた日と今日までの日数・1回の積立額・持っている量・スワップの合計)から、入金の合計を期間と積立額で確かめ、①で調べた最新のレートで、全部売った場合の手元(税引き後)と入金との差を計算する
⑥ 結論を「続ける・休む・見直す」から1つ選び、理由を3行で
⑦ AIの見立て(リラの年間下落率と、最終年のスワップ利回り)を最新の予想で更新する
注意:値下がりだけを理由にやめないこと。情報源と日付を示すこと。最終判断は私がします。`;

export interface MyNumbers {
  /** 例:「2026年1月1日」 */
  startDate: string;
  /** 始めた日を1日目として、今日が何日目か */
  dayNo: number;
  yearNo: number;
  /** 例:「毎月 10,000円」 */
  buyRule: string;
  /** 1ヶ月あたりの積立額の目安 */
  monthly: number;
  /** 入金の合計(ルールからの見積もり、または記録した値) */
  deposit: number;
  units: number;
  swapTotal: number;
  /** スワップの使い方(例:受け取って貯める) */
  swapUse: string;
  /** 記録したレート(なければ null) */
  price: number | null;
  /** 数字を記録した日(例:11月28日。なければ null) */
  recordedOn: string | null;
}

const fmt = (n: number) => Math.round(n).toLocaleString('ja-JP');

/** 自分の数字(コピー用) */
export function myNumbersText(n: MyNumbers): string {
  const lines = [
    `・始めた日:${n.startDate}(今日で${fmt(n.dayNo)}日目・${n.yearNo}年目)`,
    `・1回の積立額:${n.buyRule}(1ヶ月あたり約${fmt(n.monthly)}円)`,
    `・入金の合計(見積もり):約${fmt(n.deposit)}円`,
    `・持っている量:${fmt(n.units)}通貨(リラ)`,
    `・スワップの合計(受け取り済み分も含む):${fmt(n.swapTotal)}円`,
    `・スワップの使い方:${n.swapUse}`,
  ];
  if (n.price != null) lines.push(`・記録したレート:${n.price}円${n.recordedOn ? `(${n.recordedOn}時点)` : ''}`);
  return lines.join('\n');
}

/** AIに送る文章(資料の趣旨+点検のお願い+自分の数字)。資料を添付しなくても使える */
export function buildAiPrompt(n: MyNumbers, a: MachineAssumptions): string {
  return `${machineSummary(a)}

${AI_PROMPT_TEMPLATE}

【私の数字】
${myNumbersText(n)}`;
}
