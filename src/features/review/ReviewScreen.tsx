// AIで点検(CLAUDE.md 15.2)。
// AIに「このまま続けたら◯年後どうなるか」を聞く短い文章を作ってコピーするだけ。売買はすすめない。

import { useState } from 'react';
import type { AppData, Settings } from '../../data/storage';
import { latestRecord, planMonthsOf, startOf } from '../../data/storage';
import { CURRENT_EDITION } from '../../data/assumptions';
import type { MyNumbers } from '../../domain';
import {
  OUTLOOK_YEARS,
  addDays,
  addMonths,
  buildAiPrompt,
  dayNumber,
  estimateDeposit,
  frequencyLabel,
  monthlyAmount,
  myNumbersText,
  planEndDate,
  startOfDay,
  sw10kFromDaily,
} from '../../domain';
import { isoDate, longDate, shortDate } from '../../format';

interface Props {
  data: AppData;
  settings: Settings;
  today: Date;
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

export function ReviewScreen({ data, settings, today }: Props) {
  const last = latestRecord(data.records);
  const start = startOf(settings);
  const plan = planMonthsOf(settings);
  const targetOf = (y: number) => addDays(addMonths(start, y * 12), -1);
  const future = OUTLOOK_YEARS.filter((y) => targetOf(y) >= startOfDay(today));
  const choices: number[] = future.length ? future : [OUTLOOK_YEARS[OUTLOOK_YEARS.length - 1]];
  const [years, setYears] = useState<number>(choices.includes(settings.planYears) ? settings.planYears : choices[0]);

  const [price, setPrice] = useState(String(last?.price ?? CURRENT_EDITION.price));
  const [units, setUnits] = useState(last ? String(last.units) : '');
  const [daySwap, setDaySwap] = useState(last ? String(Math.round((last.units / 10000) * last.sw10k)) : '');
  const [copied, setCopied] = useState<'prompt' | 'error' | null>(null);

  const p = toNum(price);
  const u = toNum(units);
  const d = toNum(daySwap);
  const sw10k = sw10kFromDaily(d, u);

  const numbers: MyNumbers = {
    startDate: longDate(settings.startDate),
    years,
    targetDate: longDate(isoDate(targetOf(years))),
    planYears: settings.planYears,
    planEndDate: longDate(isoDate(planEndDate(start, plan))),
    dayNo: dayNumber(start, today),
    buyRule: frequencyLabel(settings.frequency, settings.amount),
    planTotal: monthlyAmount(settings.frequency, settings.amount) * plan,
    deposit: estimateDeposit(start, today, settings.frequency, settings.amount, plan),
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

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>AIで点検</h1>
      </header>
      <p className="note">
        文章をコピーして、ふだん使っているAI(Claudeなど)に貼りつけてください。このまま続けた場合の{numbers.targetDate}の予想を教えてくれます。決めるのは、あなたです。
      </p>

      <button className="primary" onClick={copy}>
        {copied === 'prompt' ? 'コピーしました' : 'AIに送る文章をコピー'}
      </button>
      {copied === 'error' && <p className="warn-text">コピーできませんでした。下の「AIに送る文章を見る」から、長押しで選んでください。</p>}

      <section className="card">
        <h2>何年後を聞く?</h2>
        <div className="year-chips" role="radiogroup">
          {choices.map((y) => (
            <button
              key={y}
              type="button"
              role="radio"
              aria-checked={years === y}
              className={years === y ? 'on' : ''}
              onClick={() => setYears(y)}
            >
              {y}年後
            </button>
          ))}
        </div>
        <p className="note" style={{ marginTop: 6 }}>
          始めた日から{years}年後:{numbers.targetDate}
          {years > settings.planYears ? `(積立は${settings.planYears}年で終わり、その後は持ち続ける前提)` : ''}
        </p>
      </section>

      <section className="card">
        <h2>今の数字</h2>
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
        <pre className="numbers">{myNumbersText(numbers)}</pre>
        <details className="prompt-preview">
          <summary>AIに送る文章を見る</summary>
          <pre>{prompt}</pre>
        </details>
        <p className="note" style={{ marginTop: 8 }}>
          AIが最後に出す見立ての数字(①〜③)は、「見通し」の「AIの見立てを入れる」に入れてください。
        </p>
      </section>
    </div>
  );
}
