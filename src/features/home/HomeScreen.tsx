// ホーム(木の育成画面)。開いて見ただけで状況が分かることを目指す。
// 表示するのは記録の計算結果だけ。売買をすすめる言葉は出さない。

import type { AppData, Settings, StoredRecord } from '../../data/storage';
import { latestRecord, planMonthsOf, startOf } from '../../data/storage';
import {
  dayNumber,
  estimateDeposit,
  evaluatePosition,
  frequencyLabel,
  growthMonth,
  isCompleted,
  monthNumber,
  nextStage,
  planEndDate,
  swapIncome,
  treeStage,
  yearNumber,
} from '../../domain';
import type { TreeMood } from '../../components/Tree';
import { Tree } from '../../components/Tree';
import { isoDate, longDate, num, parseIsoDate, pct, shortDate, signedYen, yen } from '../../format';

interface Props {
  data: AppData;
  settings: Settings;
  today: Date;
  mood: TreeMood;
  message: string;
  onCheckin: () => void;
  onTapTree: () => void;
}

export function stageMessage(monthNo: number, planMonths: number): string {
  switch (treeStage(monthNo, planMonths).id) {
    case 'seed':
      return '土の中で、芽を出す準備をしています';
    case 'sprout':
      return '小さな芽が出ました';
    case 'seedling':
      return '少しずつ、葉っぱが増えています';
    case 'young':
      return '幹がしっかりしてきました';
    case 'tree':
      return '実が、毎日少しずつなっています';
    case 'big':
      return 'たくさんの実をつけています';
    case 'complete':
      return `年。みのりの木になりました`;
  }
}

function MonthGrid({ monthNo, planMonths }: { monthNo: number; planMonths: number }) {
  return (
    <div
      className={planMonths > 120 ? 'month-grid wide' : 'month-grid'}
      aria-label={`${planMonths}ヶ月のうち${monthNo}ヶ月`}
    >
      {Array.from({ length: planMonths }, (_, i) => (
        <span key={i} className={i < monthNo ? (i === monthNo - 1 ? 'on now' : 'on') : ''} />
      ))}
    </div>
  );
}

function Numbers({ record, settings }: { record: StoredRecord; settings: Settings }) {
  const cost =
    record.cost ??
    estimateDeposit(startOf(settings), parseIsoDate(record.date), settings.frequency, settings.amount, planMonthsOf(settings));
  const pos = evaluatePosition({ units: record.units, price: record.price, cost, swap: record.swapTotal });
  const income = swapIncome(record.units, record.sw10k);
  const recovered = Math.max(0, Math.min(1, pos.recoverRate));

  return (
    <>
      <section className="card fruit">
        <div className="label">木がくれる実(月額スワップ)</div>
        <div className="big">
          {num(income.month)}
          <small>円/月</small>
        </div>
        <div className="sub">1日 {num(income.day)}円・1年 {num(income.year)}円(今の水準での目安)</div>
      </section>

      <section className="card">
        <div className="kv">
          <span>持っている量</span>
          <span>{num(record.units)} 通貨</span>
        </div>
        <div className="kv">
          <span>平均の買値</span>
          <span>{record.units > 0 ? `${(cost / record.units).toFixed(3)}円` : '—'}</span>
        </div>
        <div className="kv">
          <span>評価額(レート {record.price}円)</span>
          <span>{yen(pos.value)}</span>
        </div>
        <div className="kv">
          <span>スワップの合計</span>
          <span>{yen(record.swapTotal)}</span>
        </div>
      </section>

      <section className="card">
        <div className="kv">
          <span>全部売ると(評価額+スワップの合計)</span>
          <strong>{yen(pos.hand)}</strong>
        </div>
        <div className="kv">
          <span>入れたお金</span>
          <span>{yen(cost)}</span>
        </div>
        <div className="kv">
          <span>入金との差</span>
          <span className={pos.tonton ? 'tonton' : pos.diff >= 0 ? 'plus' : 'minus'}>
            {signedYen(pos.diff)}
            {pos.tonton && <em className="chip">ほぼトントン</em>}
          </span>
        </div>

        <div className="bar-block">
          <div className="kv">
            <span>木の購入費用</span>
            <span>
              {pos.machineCost > 0 ? `残り ${yen(pos.machineCost)}` : `回収済み +${yen(-pos.machineCost)}`}
            </span>
          </div>
          <div className="bar">
            <div className="bar-fill" style={{ width: `${recovered * 100}%` }} />
          </div>
          <small>実(スワップ)で、木の代金の {pct(pos.recoverRate, 0)} を取りもどしました</small>
        </div>
      </section>

      <p className="note center">
        {shortDate(record.date)}の記録・レート {record.price}円・1万通貨あたり {record.sw10k}円/日
        {record.cost == null && '・入金は見積もり'}
      </p>
    </>
  );
}

export function HomeScreen({ data, settings, today, mood, message, onCheckin, onTapTree }: Props) {
  const start = startOf(settings);
  const plan = planMonthsOf(settings);
  const monthNo = monthNumber(start, today, plan);
  const days = dayNumber(start, today);
  const completed = isCompleted(start, today, plan);
  const stage = treeStage(monthNo, plan);
  const next = nextStage(monthNo, plan);
  const record = latestRecord(data.records);
  const depositNow = estimateDeposit(start, today, settings.frequency, settings.amount, plan);
  return (
    <div className="screen home">
      <header className="topbar">
        <span className="brand">トルコリラマシーン</span>
      </header>

      <section className="tree-card">
        <div className="bubble">{message}</div>
        <button className="tree-button" onClick={onTapTree} aria-label="木にさわる">
          <Tree monthNo={growthMonth(monthNo, plan)} mood={mood} />
        </button>
        <div className="stage">
          <span className="stage-name">{stage.name}</span>
          <span className="progress">
            {monthNo === 0 ? 'はじまる前' : completed ? '完成' : `${monthNo} / ${plan} ヶ月目`}
          </span>
        </div>
        {next && monthNo > 0 && <div className="next">あと {next.inMonths}ヶ月で「{next.stage.name}」</div>}
        <MonthGrid monthNo={monthNo} planMonths={plan} />
      </section>

      <button className="primary" onClick={onCheckin}>
        {record ? '様子を記録する' : 'はじめて記録する'}
      </button>

      <section className="card summary">
        <div className="kv">
          <span>始めた日</span>
          <span>{longDate(settings.startDate)}</span>
        </div>
        <div className="kv">
          <span>完成</span>
          <span>
            {settings.planYears}年後({longDate(isoDate(planEndDate(start, plan)))})
          </span>
        </div>
        <div className="kv">
          <span>今日で</span>
          <strong>
            {days > 0 ? `${num(days)}日目` : 'はじまる前'}
            {days > 0 && <small>({yearNumber(monthNo)}年目)</small>}
          </strong>
        </div>
        <div className="kv">
          <span>積立のしかた</span>
          <span>{frequencyLabel(settings.frequency, settings.amount)}</span>
        </div>
        <div className="kv">
          <span>入れたお金(ルールからの見積もり)</span>
          <span>{yen(depositNow)}</span>
        </div>
      </section>

      {record ? (
        <Numbers record={record} settings={settings} />
      ) : (
        <section className="card empty">
          <p>
            らくつむのアプリの数字を写すと、ここに「木がくれる実」が出ます。
          </p>
        </section>
      )}

      <footer className="foot">
        表示は入力した数字と一定の仮定にもとづく試算で、将来を約束するものではありません。売買をすすめるものではありません。
      </footer>
    </div>
  );
}
