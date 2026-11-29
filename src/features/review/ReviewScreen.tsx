// 年1回の点検(CLAUDE.md 9章)。
// アプリが出すのは「目安」との比較結果と、AIに送る文章だけ。結論はユーザーが自分で選ぶ。

import { useState } from 'react';
import type { AppData, PolicyView, Settings, StoredReview } from '../../data/storage';
import { latestRecord, startOf } from '../../data/storage';
import { CURRENT_EDITION } from '../../data/assumptions';
import type { MachineAssumptions, MyNumbers, ReviewRecord } from '../../domain';
import {
  buildAiPrompt,
  checkReview,
  dayNumber,
  estimateDeposit,
  frequencyLabel,
  monthNumber,
  monthlyAmount,
  myNumbersText,
  swapYield,
  yearNumber,
} from '../../domain';
import { isoDate, longDate, num, pct, shortDate } from '../../format';

interface Props {
  data: AppData;
  settings: Settings;
  today: Date;
  onSave: (r: StoredReview) => void;
}

const DECISIONS: { v: ReviewRecord['decision']; label: string; note: string }[] = [
  { v: 'continue', label: '続ける', note: 'これまでどおり積み立てる' },
  { v: 'pause', label: '休む', note: '新しく買うのを休む(持っている分はそのまま)' },
  { v: 'rethink', label: '見直す', note: 'ルールそのものを考え直す' },
];
const DECISION_LABEL: Record<ReviewRecord['decision'], string> = { continue: '続ける', pause: '休む', rethink: '見直す' };

const POLICY: { v: PolicyView; label: string }[] = [
  { v: 'calm', label: '落ち着いている' },
  { v: 'rough', label: '荒れている気がする' },
  { v: 'unknown', label: 'わからない(AIに聞く)' },
];

const toNum = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(/,/g, '')));

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 古いブラウザなど:選択してコピー
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

export function ReviewScreen({ data, settings, today, onSave }: Props) {
  const last = latestRecord(data.records);
  const year = today.getFullYear();
  const thisYear = data.reviews.find((r) => r.year === year);

  const [price, setPrice] = useState(String(last?.price ?? CURRENT_EDITION.price));
  const [sw10k, setSw10k] = useState(String(last?.sw10k ?? CURRENT_EDITION.sw10k));
  const [policy, setPolicy] = useState<PolicyView | null>(null);
  const [decision, setDecision] = useState<ReviewRecord['decision'] | null>(null);
  const [memo, setMemo] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const p = toNum(price);
  const s = toNum(sw10k);
  const inputsOk = p > 0 && Number.isFinite(s);
  const check = inputsOk ? checkReview({ price: p, sw10k: s, minYield: CURRENT_EDITION.review.minYieldPct / 100 }) : null;

  const start = startOf(settings);
  const monthNo = monthNumber(start, today);
  const numbers: MyNumbers = {
    startDate: longDate(settings.startDate),
    dayNo: dayNumber(start, today),
    yearNo: Math.max(1, yearNumber(monthNo)),
    buyRule: frequencyLabel(settings.frequency, settings.amount),
    monthly: monthlyAmount(settings.frequency, settings.amount),
    deposit: estimateDeposit(start, today, settings.frequency, settings.amount),
    units: last?.units ?? 0,
    swapTotal: last?.swapTotal ?? 0,
    swapUse: settings.swapUse === 'FUND' ? '現金にして積立の代金に回す' : '受け取って貯める',
    price: last?.price ?? null,
    recordedOn: last ? shortDate(last.date) : null,
  };
  const ed = CURRENT_EDITION;
  const assumptions: MachineAssumptions = {
    label: ed.label,
    dep1Pct: ed.ai.dep1Pct,
    dep1Years: ed.ai.dep1Years,
    dep2Pct: ed.ai.dep2Pct,
    swapNowPct: Math.round(swapYield(ed.sw10k, ed.price) * 100),
    swapEndPct: ed.ai.swapEndPct,
    minYieldPct: ed.review.minYieldPct,
  };
  const prompt = buildAiPrompt(numbers, assumptions);

  const copy = async (key: string, text: string) => {
    const ok = await copyText(text);
    setCopied(ok ? key : 'error');
    setTimeout(() => setCopied(null), 2500);
  };

  const save = () => {
    if (!decision || !policy || !inputsOk) return;
    onSave({
      year,
      date: isoDate(today),
      decision,
      policy,
      price: p,
      sw10k: s,
      units: numbers.units,
      swapTotal: numbers.swapTotal,
      ...(memo.trim() ? { memo: memo.trim() } : {}),
    });
    setSaved(true);
  };

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>年に1回の点検</h1>
      </header>
      <p className="note">
        毎年1月に、ルールを続けられる状態かを確かめます。
        {thisYear ? `${year}年の点検は${shortDate(thisYear.date)}に済んでいます(やり直すと上書きされます)。` : ''}
      </p>

      <section className="card">
        <h2>1. 今の数字</h2>
        <p className="note">らくつむのアプリで、今のレートとスワップを確かめて入れてください。</p>
        <div className="two">
          <label className="field">
            <span>今のレート</span>
            <div className="row">
              <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
              <span className="unit">円</span>
            </div>
          </label>
          <label className="field">
            <span>スワップ(1万通貨)</span>
            <div className="row">
              <input inputMode="decimal" value={sw10k} onChange={(e) => setSw10k(e.target.value)} />
              <span className="unit">円/日</span>
            </div>
          </label>
        </div>
      </section>

      <section className="card">
        <h2>2. 3つの目安</h2>
        {check ? (
          <ul className="checks">
            <li className={check.negativeSwap || check.belowMinYield ? 'hit' : 'ok'}>
              <strong>スワップの年利:{pct(check.yield)}</strong>
              <span>
                {check.negativeSwap
                  ? '—'
                  : check.belowMinYield
                    ? `${CURRENT_EDITION.review.minYieldPct}%を下回っています。ルールでは「新しく買うのを休む」目安にあたります。`
                    : `${CURRENT_EDITION.review.minYieldPct}%以上です。目安の範囲内です。`}
              </span>
            </li>
            <li className={check.negativeSwap ? 'hit' : 'ok'}>
              <strong>スワップの向き:{check.negativeSwap ? 'マイナス(支払い)' : 'プラス(受け取り)'}</strong>
              <span>
                {check.negativeSwap
                  ? 'ルールでは「新しく買うのを止める」目安にあたります。'
                  : '受け取りです。目安の範囲内です。'}
              </span>
            </li>
            <li className={policy === 'rough' ? 'hit' : policy === 'calm' ? 'ok' : 'ask'}>
              <strong>トルコの政策</strong>
              <span>インフレ中に利下げを続けるなど、荒れた政策に戻っていないか。あなたの見方は?</span>
              <div className="choice-row">
                {POLICY.map((o) => (
                  <button key={o.v} className={policy === o.v ? 'on' : ''} onClick={() => setPolicy(o.v)}>
                    {o.label}
                  </button>
                ))}
              </div>
            </li>
          </ul>
        ) : (
          <p className="note">レートとスワップを入れると、目安と比べた結果が出ます。</p>
        )}
        <p className="calm-note">
          少し値下がりしただけ、見立てが少し悪くなっただけでは、やめない。それがこのルールの考え方です。
        </p>
      </section>

      <section className="card">
        <h2>3. AIと一緒に確かめる</h2>
        <p className="note">
          文章をコピーして、ふだん使っているAI(Claudeなど)に貼りつけてください。資料「トルコリラマシーン入門」の要点(しくみ・ルール・リスク・AIの見立て)と、あなたの数字が入っているので、資料を添付しなくても点検を頼めます。最後に決めるのは、あなたです。
        </p>
        <pre className="numbers">{myNumbersText(numbers)}</pre>
        {!last && <p className="warn-text">まだ記録がないため、持っている量とスワップの合計は0になっています。</p>}
        <div className="copy-row">
          <button className="secondary" onClick={() => copy('prompt', prompt)}>
            {copied === 'prompt' ? 'コピーしました' : 'AIに送る文章をコピー'}
          </button>
          <button className="secondary" onClick={() => copy('numbers', myNumbersText(numbers))}>
            {copied === 'numbers' ? 'コピーしました' : '数字だけコピー'}
          </button>
        </div>
        {copied === 'error' && <p className="warn-text">コピーできませんでした。上の文字を長押しして選んでください。</p>}
        <details className="prompt-preview">
          <summary>AIに送る文章を見る</summary>
          <pre>{prompt}</pre>
        </details>
      </section>

      <section className="card">
        <h2>4. 今年の結論</h2>
        <p className="note">目安とAIの意見を見たうえで、あなたが選んでください。アプリは選びません。</p>
        <div className="decisions">
          {DECISIONS.map((d) => (
            <button key={d.v} className={decision === d.v ? 'on' : ''} onClick={() => setDecision(d.v)}>
              <strong>{d.label}</strong>
              <small>{d.note}</small>
            </button>
          ))}
        </div>
        <label className="field">
          <span>メモ(任意)</span>
          <textarea rows={3} value={memo} placeholder="AIの意見や、自分の考えなど" onChange={(e) => setMemo(e.target.value)} />
        </label>
        <button className="primary wide" disabled={!decision || !policy || !inputsOk} onClick={save}>
          {saved ? '記録しました' : '点検を記録する'}
        </button>
        {(!decision || !policy) && <p className="note center">政策の見方と、結論を選ぶと記録できます。</p>}
      </section>

      {data.reviews.length > 0 && (
        <section className="card">
          <h2>これまでの点検</h2>
          <table className="history">
            <thead>
              <tr>
                <th>年</th>
                <th>年利</th>
                <th>持っている量</th>
                <th>結論</th>
              </tr>
            </thead>
            <tbody>
              {data.reviews.map((r) => (
                <tr key={r.year}>
                  <td>{r.year}</td>
                  <td>{pct(checkReview({ price: r.price, sw10k: r.sw10k }).yield)}</td>
                  <td>{num(r.units)}</td>
                  <td>{DECISION_LABEL[r.decision]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.reviews.some((r) => r.memo) && (
            <ul className="memos">
              {data.reviews
                .filter((r) => r.memo)
                .map((r) => (
                  <li key={r.year}>
                    <strong>{r.year}年</strong> {r.memo}
                  </li>
                ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
