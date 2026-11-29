// 見通し(10年後の予想と、完成後のおこづかいの減り方)。
// 予想は入力値と仮定にもとづく目安。行動はすすめない。

import { useState } from 'react';
import type { ReactNode } from 'react';
import type { AppData, Settings } from '../../data/storage';
import { CURRENT_EDITION } from '../../data/assumptions';
import { LineChart } from '../../components/LineChart';
import { num, pct, shortDate, signedYen, yen } from '../../format';
import { latestRecord, startOf } from '../../data/storage';
import { TONTON_BAND, frequencyLabel, swapYield } from '../../domain';
import type { ScenarioChoice } from './buildOutlook';
import { buildOutlook, monthLabelYM } from './buildOutlook';

interface Props {
  data: AppData;
  settings: Settings;
  today: Date;
}

const C_HAND = '#B07A12';
const C_OWN = '#3D6FB6';

const man = (v: number) => `${(v / 10000).toFixed(1)}万円`;

function Kv({ k, v, cls }: { k: string; v: ReactNode; cls?: string }) {
  return (
    <div className="kv">
      <span>{k}</span>
      <span className={cls}>{v}</span>
    </div>
  );
}

export function OutlookScreen({ data, settings, today }: Props) {
  const [choice, setChoice] = useState<ScenarioChoice>('ai');
  const [manualPct, setManualPct] = useState(-15);
  const o = buildOutlook({
    settings,
    records: data.records,
    today,
    choice,
    manualAnnualPct: Number.isFinite(manualPct) ? manualPct : 0,
    edition: CURRENT_EDITION,
  });
  const last = latestRecord(data.records);
  const fc = o.fc;
  const ai = CURRENT_EDITION.ai;
  const endLabel = `${o.end.year}年${o.end.month}月`;

  let chart = null;
  if (fc) {
    const start = startOf(settings);
    const labels = fc.timeline.map((m) => {
      const ym = monthLabelYM(start, o.firstMonthNo + m.k);
      return `${ym.year}年${ym.month}月`;
    });
    const ticks = fc.timeline
      .map((m, idx) => ({ idx, label: labels[m.k] }))
      .filter((t) => t.label.endsWith('年1月') || t.idx === 0)
      .filter((_, j, arr) => arr.length <= 6 || j % 2 === 0)
      .map((t) => ({ i: t.idx, label: `${t.label.slice(2, 4)}年` }));
    chart = (
      <LineChart
        ariaLabel={`${endLabel}までの、全部売ったときの手元と入れたお金の予想`}
        labels={labels}
        ticks={ticks}
        format={man}
        axisFormat={(v) => `${Math.round(v / 10000)}万`}
        series={[
          { name: '全部売ると(税引後)', color: C_HAND, values: fc.timeline.map((m) => m.hand) },
          { name: settings.swapUse === 'FUND' ? '自分で入れたお金' : '入れたお金', color: C_OWN, values: fc.timeline.map((m) => m.own), dashed: true },
        ]}
      />
    );
  }

  const diff = fc ? fc.hand - fc.own : 0;
  const tonton = fc ? Math.abs(diff) <= fc.own * TONTON_BAND : false;

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>見通し</h1>
      </header>
      <p className="note">予想は、入力した数字と仮定にもとづく目安です。当たるとは限りません。</p>

      <section className="card">
        <h2>どんな前提で見る?</h2>
        <div className="segmented" role="radiogroup">
          {(
            [
              ['ai', 'AIの見立て'],
              ['history', '過去1年の変化'],
              ['manual', '自分で決める'],
            ] as const
          ).map(([v, label]) => (
            <button key={v} role="radio" aria-checked={choice === v} className={choice === v ? 'on' : ''} onClick={() => setChoice(v)}>
              {label}
            </button>
          ))}
        </div>
        {o.scenario.kind === 'ai' && (
          <p className="assume">
            リラの下落:最初の{ai.dep1Years}年は年{ai.dep1Pct}%、その後は年{ai.dep2Pct}%
            <br />
            スワップの利回り:今の{pct(swapYield(o.sw10k, o.price), 0)}から、利下げで{ai.swapEndPct}%まで下がる
            {o.fellBack && (
              <>
                <br />
                <span className="warn-text">記録が約1年分たまると「過去1年の変化」が使えます。いまはAIの見立てで表示しています。</span>
              </>
            )}
          </p>
        )}
        {choice === 'history' && o.scenario.kind === 'constant' && (
          <p className="assume">
            記録から見た過去1年の変化:年{pct(o.scenario.annual)}がつづく(スワップは今のまま)
          </p>
        )}
        {choice === 'manual' && (
          <label className="field assume">
            <span>1年あたりのレートの変化</span>
            <div className="row">
              <input type="number" step="1" value={Number.isFinite(manualPct) ? manualPct : ''} onChange={(e) => setManualPct(Number(e.target.value))} />
              <span className="unit">%/年(スワップは今のまま)</span>
            </div>
            <small>−15 なら、毎年15%ずつ下がる前提です。</small>
          </label>
        )}
        <p className="note">{CURRENT_EDITION.label}の前提数値</p>
      </section>

      {fc && (
        <>
          <p className="note center">
            {o.basis === 'record' && last
              ? `${shortDate(last.date)}の記録から、${endLabel}まで${frequencyLabel(settings.frequency, settings.amount)}をつづけた場合`
              : '記録がまだないので、はじめから10年つづけた場合の目安です'}
          </p>

          <section className="card fruit">
            <div className="label">{endLabel}(完成)に全部売ると(税引後)</div>
            <div className="big">
              {man(fc.hand)}
            </div>
            <div className="sub">
              入れたお金 {man(fc.own)}・差{' '}
              <span className={tonton ? 'tonton' : diff >= 0 ? 'plus' : 'minus'}>{signedYen(diff)}</span>
              {tonton && <em className="chip">ほぼトントン</em>}
            </div>
          </section>

          <section className="card">{chart}</section>

          <section className="card">
            <h2>{endLabel}の予想</h2>
            <Kv k="レート" v={`${fc.endPrice.toFixed(2)}円`} />
            <Kv k="持っている量" v={`${num(fc.units)}通貨`} />
            <Kv k="評価額" v={yen(fc.value)} />
            <Kv k="スワップの合計(税引前)" v={yen(fc.swap)} />
            <Kv
              k="木の購入費用"
              v={fc.cost - fc.swap > 0 ? `残り ${yen(fc.cost - fc.swap)}` : `回収済み +${yen(fc.swap - fc.cost)}`}
            />
            <Kv k="木がくれる実(月額スワップ)" v={yen(fc.monthSwap)} />
          </section>
        </>
      )}

      <section className="card">
        <h2>{o.completed ? 'これからのおこづかい' : '完成後(積立をやめたあと)のおこづかい'}</h2>
        <p className="note">
          レートが年{pct(o.after.d, 0)}ずつ下がり、スワップの利回り({pct(o.after.y, 0)})は変わらないと考えた場合の、月額スワップです。
        </p>
        <Kv k={o.completed ? '今' : '完成したとき'} v={`${yen(o.after.monthSwap0)}/月`} />
        <Kv k="5年後" v={`${yen(o.after.in5)}/月`} />
        <Kv k="10年後" v={`${yen(o.after.in10)}/月`} />
        <Kv
          k="半分になるまで"
          v={Number.isFinite(o.after.halfLife) ? `約${o.after.halfLife.toFixed(1)}年` : '半分にはならない前提'}
        />
        <div className="compare">
          税引後のスワップ利回り <strong>{pct(o.after.y * (1 - settings.taxPct / 100))}</strong>
          {o.after.compare === 'yield-higher' ? ' は、' : o.after.compare === 'even' ? ' と、' : ' は、'}
          1年の下落 <strong>{pct(o.after.d)}</strong>
          {o.after.compare === 'yield-higher' ? ' より大きい' : o.after.compare === 'even' ? ' が同じくらい' : ' より小さい'}
          という見立てです。
          <small>
            {o.after.compare === 'yield-higher'
              ? '持ち続けるほど手元が増えやすい前提です。'
              : '持ち続けるほど手元が減りやすい前提です。'}
            どうするかは、年1回の点検でご自身で決めてください。
          </small>
        </div>
        <Kv k="さらに10年持って売ると(税引後)" v={yen(o.after.sell10.hand)} />
        <Kv
          k="入れたお金との差"
          v={signedYen(o.after.sell10.diff)}
          cls={o.after.sell10.diff >= 0 ? 'plus' : 'minus'}
        />
      </section>
    </div>
  );
}
