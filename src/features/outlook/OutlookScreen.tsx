// 見通し(完成したときの予想と、完成後のおこづかいの減り方)。
// 予想は入力値と仮定にもとづく目安。行動はすすめない。

import { useState } from 'react';
import type { ReactNode } from 'react';
import type { AiView, AppData, Settings } from '../../data/storage';
import { CURRENT_EDITION } from '../../data/assumptions';
import { LineChart } from '../../components/LineChart';
import { isoDate, num, pct, shortDate, signedYen, yen } from '../../format';
import { editionAiView, latestRecord, normalizeAiView, startOf } from '../../data/storage';
import { TONTON_BAND, frequencyLabel, swapYield } from '../../domain';
import type { ScenarioChoice } from './buildOutlook';
import { buildOutlook, monthLabelYM } from './buildOutlook';

interface Props {
  data: AppData;
  settings: Settings;
  today: Date;
  onSaveAiView: (v: AiView) => void;
  onResetAiView: () => void;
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

const toNum = (s: string) => (s.trim() === '' ? NaN : Number(s));

/** AIの見立て:AI点検で出してもらった4つの数字を入れる */
function AiViewEditor({
  view,
  swapNowPct,
  endYear,
  onSave,
  onReset,
}: {
  view: AiView;
  swapNowPct: number;
  endYear: number;
  onSave: (v: AiView) => void;
  onReset: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState({
    dep1Years: String(view.dep1Years),
    dep1Pct: String(view.dep1Pct),
    dep2Pct: String(view.dep2Pct),
    swapEndPct: String(view.swapEndPct),
  });
  const draft = normalizeAiView({
    dep1Years: toNum(f.dep1Years),
    dep1Pct: toNum(f.dep1Pct),
    dep2Pct: toNum(f.dep2Pct),
    swapEndPct: toNum(f.swapEndPct),
    asOf: isoDate(),
  });

  const field = (key: keyof typeof f, label: string, unit: string, hint?: string) => (
    <label className="field">
      <span>{label}</span>
      <div className="row">
        <input inputMode="decimal" value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} />
        <span className="unit">{unit}</span>
      </div>
      {hint && <small>{hint}</small>}
    </label>
  );

  if (!editing) {
    return (
      <div className="assume">
        <p className="ai-view">
          リラの下落:今から{view.dep1Years}年は年{view.dep1Pct}%、その後は年{view.dep2Pct}%
          <br />
          スワップの利回り:今の{swapNowPct.toFixed(0)}%から、{endYear}年ごろに{view.swapEndPct}%
        </p>
        <p className="note">
          {view.asOf
            ? `${shortDate(view.asOf)}に入れた数字です。`
            : `${CURRENT_EDITION.label}の数字です。「AI点検」でAIに見立てを出してもらい、その数字を入れてください。`}
        </p>
        <button
          className="secondary wide"
          onClick={() => {
            setF({
              dep1Years: String(view.dep1Years),
              dep1Pct: String(view.dep1Pct),
              dep2Pct: String(view.dep2Pct),
              swapEndPct: String(view.swapEndPct),
            });
            setEditing(true);
          }}
        >
          AIの見立てを入れる
        </button>
      </div>
    );
  }

  return (
    <div className="assume ai-edit">
      <p className="note">「AI点検」でAIが出した見立ての数字を入れてください。</p>
      {field('dep1Years', 'リラが大きく下がる期間(今から)', '年')}
      {field('dep1Pct', 'その間の1年あたりの下落率', '%')}
      {field('dep2Pct', 'その後の1年あたりの下落率', '%', '上がる見立てなら、マイナスで入れます(例:−5)')}
      {field('swapEndPct', `${endYear}年ごろのスワップ利回り`, '%/年')}
      {!draft && <p className="warn-text">数字を確かめてください(期間は0〜10年、下落率は95%未満)。</p>}
      <div className="copy-row">
        <button
          className="secondary"
          disabled={!draft}
          onClick={() => {
            if (draft) {
              onSave(draft);
              setEditing(false);
            }
          }}
        >
          保存する
        </button>
        <button className="link" onClick={() => setEditing(false)}>
          やめる
        </button>
      </div>
      {view.asOf && (
        <button
          className="link small"
          onClick={() => {
            onReset();
            setEditing(false);
          }}
        >
          {CURRENT_EDITION.label}の数字に戻す
        </button>
      )}
    </div>
  );
}

export function OutlookScreen({ data, settings, today, onSaveAiView, onResetAiView }: Props) {
  const [choice, setChoice] = useState<ScenarioChoice>('ai');
  const [manualPct, setManualPct] = useState(-15);
  const view = data.aiView ?? editionAiView();
  const o = buildOutlook({
    settings,
    records: data.records,
    today,
    choice,
    manualAnnualPct: Number.isFinite(manualPct) ? manualPct : 0,
    edition: CURRENT_EDITION,
    aiView: view,
  });
  const last = latestRecord(data.records);
  const fc = o.fc;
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
          { name: '全部売ると', color: C_HAND, values: fc.timeline.map((m) => m.hand) },
          { name: '入れたお金', color: C_OWN, values: fc.timeline.map((m) => m.cost), dashed: true },
        ]}
      />
    );
  }

  const diff = fc ? fc.hand - fc.cost : 0;
  const tonton = fc ? Math.abs(diff) <= fc.cost * TONTON_BAND : false;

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
              ['manual', '自分で決める'],
            ] as const
          ).map(([v, label]) => (
            <button key={v} role="radio" aria-checked={choice === v} className={choice === v ? 'on' : ''} onClick={() => setChoice(v)}>
              {label}
            </button>
          ))}
        </div>
        {choice === 'ai' && (
          <AiViewEditor
            view={view}
            swapNowPct={swapYield(o.sw10k, o.price) * 100}
            endYear={o.end.year}
            onSave={onSaveAiView}
            onReset={onResetAiView}
          />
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
      </section>

      {fc && (
        <>
          <p className="note center">
            {o.basis === 'record' && last
              ? `${shortDate(last.date)}の記録から、${endLabel}まで${frequencyLabel(settings.frequency, settings.amount)}をつづけた場合`
              : `記録がまだないので、はじめから${settings.planYears}年つづけた場合の目安です`}
          </p>

          <section className="card fruit">
            <div className="label">{endLabel}(完成)に全部売ると</div>
            <div className="big">
              {man(fc.hand)}
            </div>
            <div className="sub">
              入れたお金 {man(fc.cost)}・差{' '}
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
            <Kv k="スワップの合計" v={yen(fc.swap)} />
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
          スワップの利回り <strong>{pct(o.after.y)}</strong>
          {o.after.compare === 'yield-higher' ? ' は、' : o.after.compare === 'even' ? ' と、' : ' は、'}
          1年の下落 <strong>{pct(o.after.d)}</strong>
          {o.after.compare === 'yield-higher' ? ' より大きい' : o.after.compare === 'even' ? ' が同じくらい' : ' より小さい'}
          という見立てです。
          <small>
            {o.after.compare === 'yield-higher'
              ? '持ち続けるほど手元が増えやすい前提です。'
              : o.after.compare === 'even'
                ? '持ち続けても、手元は増えも減りもしにくい前提です。'
                : '持ち続けるほど手元が減りやすい前提です。'}
            どうするかは、ご自身で決めてください。
          </small>
        </div>
        <Kv k="さらに10年持って売ると" v={yen(o.after.sell10.hand)} />
        <Kv
          k="入れたお金との差"
          v={signedYen(o.after.sell10.diff)}
          cls={o.after.sell10.diff >= 0 ? 'plus' : 'minus'}
        />
      </section>
    </div>
  );
}
