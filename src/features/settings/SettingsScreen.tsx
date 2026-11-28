// 初回設定と設定画面(同じフォームを使う)。ディスクレイマーはどちらにも表示する。
// レバレッジの入力欄は作らない(CLAUDE.md 2章)。

import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Settings } from '../../data/storage';
import { DISCLAIMER } from '../../data/disclaimer';
import { CURRENT_EDITION } from '../../data/assumptions';
import { monthlyFromDaily } from '../../domain';
import { num } from '../../format';

interface Props {
  initial: Settings;
  firstRun: boolean;
  onSave: (s: Settings) => void;
  onCancel?: () => void;
  /** データの控え(書き出し・読み込み)の欄 */
  backup?: ReactNode;
}

export function SettingsScreen({ initial, firstRun, onSave, onCancel, backup }: Props) {
  const [s, setS] = useState<Settings>(initial);
  const [agreed, setAgreed] = useState(!firstRun);
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 12 }, (_, i) => thisYear - 10 + i);
  const dailyOk = Number.isFinite(s.daily) && s.daily > 0;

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
          毎月1万円をトルコリラにして、10年つづける。
          <br />
          その様子を、1本の木を育てるように見守るアプリです。
        </p>
      )}

      <section className="card">
        <h2>あなたのルール</h2>
        <label className="field">
          <span>はじめた月</span>
          <div className="row">
            <select
              value={s.start.year}
              onChange={(e) => setS({ ...s, start: { ...s.start, year: Number(e.target.value) } })}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}年
                </option>
              ))}
            </select>
            <select
              value={s.start.month}
              onChange={(e) => setS({ ...s, start: { ...s.start, month: Number(e.target.value) } })}
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {m}月
                </option>
              ))}
            </select>
          </div>
        </label>

        <label className="field">
          <span>らくつむの1日の積立額(毎営業日)</span>
          <div className="row">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              value={Number.isFinite(s.daily) ? s.daily : ''}
              onChange={(e) => setS({ ...s, daily: Number(e.target.value) })}
            />
            <span className="unit">円</span>
          </div>
          <small>{dailyOk ? `1ヶ月あたり 約${num(monthlyFromDaily(s.daily))}円` : '1円以上を入れてください'}</small>
        </label>

        <fieldset className="field">
          <span>スワップの使い方</span>
          <label className="radio">
            <input type="radio" checked={s.swapUse === 'KEEP'} onChange={() => setS({ ...s, swapUse: 'KEEP' })} />
            受け取って貯める
          </label>
          <label className="radio">
            <input type="radio" checked={s.swapUse === 'FUND'} onChange={() => setS({ ...s, swapUse: 'FUND' })} />
            積立の代金に回す(自分で入れるお金が少しずつ減る)
          </label>
        </fieldset>

        {!firstRun && (
          <>
            <label className="field">
              <span>税率</span>
              <div className="row">
                <input
                  type="number"
                  step="0.001"
                  value={s.taxPct}
                  onChange={(e) => setS({ ...s, taxPct: Number(e.target.value) })}
                />
                <span className="unit">%</span>
              </div>
            </label>
            <label className="field">
              <span>「あらしの月」とみなす前回からの下落</span>
              <div className="row">
                <input
                  type="number"
                  min={1}
                  value={s.dropThresholdPct}
                  onChange={(e) => setS({ ...s, dropThresholdPct: Number(e.target.value) })}
                />
                <span className="unit">%以上</span>
              </div>
            </label>
            <p className="note">前提の数値:{CURRENT_EDITION.label}</p>
          </>
        )}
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

      <button className="primary" disabled={!agreed || !dailyOk} onClick={() => onSave(s)}>
        {firstRun ? '木を植える' : '保存する'}
      </button>

      {backup}
    </div>
  );
}
