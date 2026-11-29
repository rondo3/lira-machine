// 木の様子を記録する(らくつむアプリに出ている数字を写す)。
// 将来はスクリーンショットから読み取る予定(CLAUDE.md 15.2)。

import { useState } from 'react';
import type { Settings, StoredRecord } from '../../data/storage';
import { startOf } from '../../data/storage';
import { estimateDeposit, frequencyLabel } from '../../domain';
import { isoDate, num, parseIsoDate } from '../../format';
import { CURRENT_EDITION } from '../../data/assumptions';

interface Props {
  settings: Settings;
  previous: StoredRecord | null;
  onSave: (r: StoredRecord) => void;
  onClose: () => void;
}

const toNum = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(/,/g, '')));

export function CheckinSheet({ settings, previous, onSave, onClose }: Props) {
  const [date, setDate] = useState(isoDate());
  const [units, setUnits] = useState('');
  const [swap, setSwap] = useState('');
  const [price, setPrice] = useState(previous ? String(previous.price) : '');
  const [sw10k, setSw10k] = useState(String(previous?.sw10k ?? CURRENT_EDITION.sw10k));
  const [cost, setCost] = useState('');
  const [own, setOwn] = useState('');
  const [more, setMore] = useState(false);

  const estimate = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? estimateDeposit(startOf(settings), parseIsoDate(date), settings.frequency, settings.amount)
    : 0;
  const u = toNum(units);
  const sw = toNum(swap);
  const p = toNum(price);
  const s10 = toNum(sw10k);
  const valid = u >= 0 && sw >= 0 && p > 0 && Number.isFinite(s10) && /^\d{4}-\d{2}-\d{2}$/.test(date);

  const save = () => {
    if (!valid) return;
    const c = toNum(cost);
    const o = toNum(own);
    onSave({
      date,
      units: u,
      swapTotal: sw,
      price: p,
      sw10k: s10,
      ...(c > 0 ? { cost: c } : {}),
      ...(settings.swapUse === 'FUND' && o > 0 ? { own: o } : {}),
    });
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="木の様子を記録する" onClick={(e) => e.stopPropagation()}>
        <header className="screen-head">
          <h2>木の様子を記録する</h2>
          <button className="link" onClick={onClose}>
            とじる
          </button>
        </header>
        <p className="note">らくつむのアプリに出ている数字を写してください。</p>

        <label className="field">
          <span>持っている量</span>
          <div className="row">
            <input inputMode="numeric" placeholder={previous ? num(previous.units) : '例:106000'} value={units} onChange={(e) => setUnits(e.target.value)} />
            <span className="unit">通貨</span>
          </div>
        </label>
        <label className="field">
          <span>スワップの合計(受け取り済みも含む)</span>
          <div className="row">
            <input inputMode="numeric" placeholder={previous ? num(previous.swapTotal) : '例:44000'} value={swap} onChange={(e) => setSwap(e.target.value)} />
            <span className="unit">円</span>
          </div>
        </label>
        <label className="field">
          <span>今のレート</span>
          <div className="row">
            <input inputMode="decimal" placeholder="例:3.15" value={price} onChange={(e) => setPrice(e.target.value)} />
            <span className="unit">円</span>
          </div>
        </label>

        <button className="link small" onClick={() => setMore(!more)}>
          {more ? '▲ くわしい項目をとじる' : '▼ くわしい項目(ふだんは そのままで大丈夫)'}
        </button>

        {more && (
          <>
            <label className="field">
              <span>記録する日</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label className="field">
              <span>1万通貨あたりのスワップ(円/日)</span>
              <div className="row">
                <input inputMode="decimal" value={sw10k} onChange={(e) => setSw10k(e.target.value)} />
                <span className="unit">円</span>
              </div>
            </label>
            <label className="field">
              <span>入金の合計</span>
              <div className="row">
                <input inputMode="numeric" placeholder={`自動の見積もり:${num(estimate)}`} value={cost} onChange={(e) => setCost(e.target.value)} />
                <span className="unit">円</span>
              </div>
              <small>空のままなら、ルール({frequencyLabel(settings.frequency, settings.amount)})から見積もります。</small>
            </label>
            {settings.swapUse === 'FUND' && (
              <label className="field">
                <span>自分で入れたお金の合計</span>
                <div className="row">
                  <input inputMode="numeric" placeholder="空のままなら自動で見積もり" value={own} onChange={(e) => setOwn(e.target.value)} />
                  <span className="unit">円</span>
                </div>
              </label>
            )}
          </>
        )}

        <button className="primary" disabled={!valid} onClick={save}>
          記録する
        </button>
      </div>
    </div>
  );
}
