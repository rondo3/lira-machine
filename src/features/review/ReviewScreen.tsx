// 年1回の点検(CLAUDE.md 9章・15.2)。
// アプリが出すのは「目安」との比較結果と、AIに10年後の予想を聞く短い文章だけ。売買はすすめない。

import { useState } from 'react';
import type { AppData, Settings, StoredReview } from '../../data/storage';
import { latestRecord, startOf } from '../../data/storage';
import { CURRENT_EDITION } from '../../data/assumptions';
import type { MyNumbers } from '../../domain';
import {
  buildAiPrompt,
  checkReview,
  dayNumber,
  estimateDeposit,
  frequencyLabel,
  monthlyAmount,
  myNumbersText,
  planEndDate,
  sw10kFromDaily,
} from '../../domain';
import { isoDate, longDate, num, pct, shortDate } from '../../format';

interface Props {
  data: AppData;
  settings: Settings;
  today: Date;
  onSave: (r: StoredReview) => void;
}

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
  const minYieldPct = CURRENT_EDITION.review.minYieldPct;

  const [price, setPrice] = useState(String(last?.price ?? CURRENT_EDITION.price));
  const [units, setUnits] = useState(last ? String(last.units) : '');
  const [daySwap, setDaySwap] = useState(last ? String(Math.round((last.units / 10000) * last.sw10k)) : '');
  const [copied, setCopied] = useState<'prompt' | 'error' | null>(null);
  const [saved, setSaved] = useState(false);

  const p = toNum(price);
  const u = toNum(units);
  const d = toNum(daySwap);
  const sw10k = sw10kFromDaily(d, u);
  const inputsOk = p > 0 && sw10k != null;
  const check = inputsOk ? checkReview({ price: p, sw10k: sw10k!, minYield: minYieldPct / 100 }) : null;

  const start = startOf(settings);
  const numbers: MyNumbers = {
    startDate: longDate(settings.startDate),
    endDate: longDate(isoDate(planEndDate(start))),
    dayNo: dayNumber(start, today),
    buyRule: frequencyLabel(settings.frequency, settings.amount),
    planTotal: monthlyAmount(settings.frequency, settings.amount) * 120,
    deposit: estimateDeposit(start, today, settings.frequency, settings.amount),
    units: u > 0 ? u : 0,
    swapTotal: last?.swapTotal ?? 0,
    daySwap: Number.isFinite(d) ? d : null,
    price: p > 0 ? p : null,
    asOf: shortDate(isoDate(today)),
  };
  const prompt = buildAiPrompt(numbers);

  const copy = async () => {
    const ok = await copyText(prompt);
    setCopied(ok ? 'prompt' : 'error');
    setTimeout(() => setCopied(null), 2500);
  };

  const save = () => {
    if (!inputsOk) return;
    onSave({
      year,
      date: isoDate(today),
      price: p,
      sw10k: sw10k!,
      daySwap: d,
      units: u,
      swapTotal: numbers.swapTotal,
    });
    setSaved(true);
  };

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>年に1回の点検</h1>
      </header>
      <p className="note">
        毎年1月に、スワップの目安を確かめて、AIに10年後の予想を聞きます。
        {thisYear ? `${year}年の点検は${shortDate(thisYear.date)}に記録してあります。` : ''}
      </p>

      <section className="card">
        <h2>1. 今の数字</h2>
        <p className="note">らくつむのアプリで、今のレートと、1日分のスワップ(持っている全部の合計)を確かめて入れてください。</p>
        <div className="two">
          <label className="field">
            <span>今のレート</span>
            <div className="row">
              <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
              <span className="unit">円</span>
            </div>
          </label>
          <label className="field">
            <span>1日のスワップ</span>
            <div className="row">
              <input inputMode="decimal" placeholder="例:77" value={daySwap} onChange={(e) => setDaySwap(e.target.value)} />
              <span className="unit">円</span>
            </div>
          </label>
        </div>
        <label className="field" style={{ marginTop: 12 }}>
          <span>持っている量</span>
          <div className="row">
            <input inputMode="numeric" placeholder="例:32000" value={units} onChange={(e) => setUnits(e.target.value)} />
            <span className="unit">通貨</span>
          </div>
          <small>{last ? `${shortDate(last.date)}の記録から入れています。` : 'まだ記録がないので、入れてください。'}</small>
        </label>
        {sw10k != null && (
          <p className="calc">
            1万通貨あたりのスワップ:<strong>1日 約{sw10k.toFixed(1)}円</strong>
            <small>(1日のスワップ ÷ 持っている量 × 1万)</small>
          </p>
        )}
      </section>

      <section className="card">
        <h2>2. スワップの目安</h2>
        {check ? (
          <ul className="checks">
            <li className={check.negativeSwap || check.belowMinYield ? 'hit' : 'ok'}>
              <strong>スワップの年利:{pct(check.yield)}</strong>
              <span>
                {check.negativeSwap
                  ? '—'
                  : check.belowMinYield
                    ? `${minYieldPct}%を下回っています。ルールでは「新しく買うのを休む」目安にあたります。`
                    : `${minYieldPct}%以上です。目安の範囲内です。`}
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
          </ul>
        ) : (
          <p className="note">レート・1日のスワップ・持っている量を入れると、目安と比べた結果が出ます。</p>
        )}
        <p className="calm-note">
          少し値下がりしただけ、見立てが少し悪くなっただけでは、やめない。それがこのルールの考え方です。
        </p>
      </section>

      <section className="card">
        <h2>3. AIに10年後を聞く</h2>
        <p className="note">
          文章をコピーして、ふだん使っているAI(Claudeなど)に貼りつけてください。このまま続けた場合の{numbers.endDate}の予想を教えてくれます。決めるのは、あなたです。
        </p>
        <pre className="numbers">{myNumbersText(numbers)}</pre>
        <button className="secondary wide" onClick={copy}>
          {copied === 'prompt' ? 'コピーしました' : 'AIに送る文章をコピー'}
        </button>
        {copied === 'error' && <p className="warn-text">コピーできませんでした。下の文章を長押しして選んでください。</p>}
        <details className="prompt-preview">
          <summary>AIに送る文章を見る</summary>
          <pre>{prompt}</pre>
        </details>
      </section>

      <button className="primary" disabled={!inputsOk} onClick={save}>
        {saved ? '記録しました' : '今年の点検を記録する'}
      </button>
      <p className="note center">記録すると、その年の数字が残り、点検のバッジがもらえます。</p>

      {data.reviews.length > 0 && (
        <section className="card">
          <h2>これまでの点検</h2>
          <table className="history">
            <thead>
              <tr>
                <th>年</th>
                <th>年利</th>
                <th>1日のスワップ</th>
                <th>持っている量</th>
              </tr>
            </thead>
            <tbody>
              {data.reviews.map((r) => (
                <tr key={r.year}>
                  <td>{r.year}</td>
                  <td>{pct(checkReview({ price: r.price, sw10k: r.sw10k }).yield)}</td>
                  <td>{num(r.daySwap ?? (r.units / 10000) * r.sw10k)}円</td>
                  <td>{num(r.units)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
