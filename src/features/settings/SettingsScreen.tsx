// 初回設定と設定画面(同じフォームを使う)。ディスクレイマーはどちらにも表示する。
// レバレッジの入力欄は作らない(CLAUDE.md 2章)。

import { useState } from 'react';
import type { Settings } from '../../data/storage';
import { PLAN_YEAR_CHOICES, planMonthsOf, startOf } from '../../data/storage';
import { DISCLAIMER } from '../../data/disclaimer';
import { CURRENT_EDITION } from '../../data/assumptions';
import type { Frequency } from '../../domain';
import { dayNumber, monthlyAmount, planEndDate } from '../../domain';
import { isoDate, longDate, num, toNum } from '../../format';

interface Props {
  initial: Settings;
  firstRun: boolean;
  onSave: (s: Settings) => void;
  onCancel?: () => void;
}

const FREQS: { v: Frequency; label: string; unit: string }[] = [
  { v: 'monthly', label: '毎月', unit: '1回(1ヶ月)の積立額' },
  { v: 'weekly', label: '毎週', unit: '1回(1週間)の積立額' },
  { v: 'daily', label: '毎日(営業日)', unit: '1回(1日)の積立額' },
];

export function SettingsScreen({ initial, firstRun, onSave, onCancel }: Props) {
  const [s, setS] = useState<Settings>(initial);
  // 入力欄は打ったとおりの文字で持つ(全部消しても0にならないように)
  const [amountText, setAmountText] = useState(String(initial.amount));
  const [agreed, setAgreed] = useState(!firstRun);
  const amountOk = Number.isFinite(s.amount) && s.amount > 0;
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(s.startDate) && Number(s.startDate.slice(0, 4)) >= 2000;
  const freq = FREQS.find((f) => f.v === s.frequency) ?? FREQS[0];
  const days = dateOk ? dayNumber(startOf(s), new Date()) : 0;

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>{firstRun ? 'はじめに' : '設定'}</h1>
        {!firstRun && onCancel && (
          <button className="link" onClick={onCancel}>
            もどる
          </button>
        )}
      </header>

      {firstRun && (
        <p className="lead">
          毎月1万円をトルコリラにして、決めた年数つづける。
          <br />
          その様子を、1本の木を育てるように見守るアプリです。
        </p>
      )}

      <section className="card">
        <h2>あなたのルール</h2>
        <label className="field">
          <span>始めた日</span>
          <input type="date" value={s.startDate} max="2100-12-31" onChange={(e) => setS({ ...s, startDate: e.target.value })} />
          <small>
            {!dateOk ? '日付を入れてください' : days > 0 ? `今日で ${num(days)}日目です` : 'これから始める日です'}
          </small>
        </label>

        <fieldset className="field">
          <span>何年で完成?</span>
          <div className="year-chips" role="radiogroup">
            {PLAN_YEAR_CHOICES.map((y) => (
              <button
                key={y}
                type="button"
                role="radio"
                aria-checked={s.planYears === y}
                className={s.planYears === y ? 'on' : ''}
                onClick={() => setS({ ...s, planYears: y })}
              >
                {y}年
              </button>
            ))}
          </div>
          <small>{dateOk ? `完成:${longDate(isoDate(planEndDate(startOf(s), planMonthsOf(s))))}` : ''}</small>
        </fieldset>

        <fieldset className="field">
          <span>らくつむの積立の頻度</span>
          <div className="segmented" role="radiogroup">
            {FREQS.map((f) => (
              <button
                key={f.v}
                type="button"
                role="radio"
                aria-checked={s.frequency === f.v}
                className={s.frequency === f.v ? 'on' : ''}
                onClick={() => setS({ ...s, frequency: f.v })}
              >
                {f.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span>{freq.unit}</span>
          <div className="row">
            <input
              inputMode="numeric"
              value={amountText}
              onChange={(e) => {
                setAmountText(e.target.value);
                setS({ ...s, amount: toNum(e.target.value) });
              }}
            />
            <span className="unit">円</span>
          </div>
          <small>
            {!amountOk
              ? '1円以上を入れてください'
              : s.frequency === 'monthly'
                ? `1ヶ月 ${num(s.amount)}円・${s.planYears}年で ${num(s.amount * planMonthsOf(s))}円`
                : `1ヶ月あたり 約${num(monthlyAmount(s.frequency, s.amount))}円`}
          </small>
        </label>

        {!firstRun && <p className="note">前提の数値:{CURRENT_EDITION.label}</p>}
      </section>

      <section className="card disclaimer">
        <h2>ご確認ください</h2>
        <ul>
          {DISCLAIMER.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
        {firstRun && (
          <label className="check">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            読みました
          </label>
        )}
      </section>

      <button className="primary" disabled={!agreed || !amountOk || !dateOk} onClick={() => onSave(s)}>
        {firstRun ? '木を植える' : '保存する'}
      </button>

    </div>
  );
}
