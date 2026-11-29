// ホーム(木の育成画面)。開いて見ただけで状況が分かることを目指す。
// 表示するのは記録の計算結果だけ。売買をすすめる言葉は出さない。

import type { AppData, Settings, StoredRecord } from '../../data/storage';
import { latestRecord, startOf } from '../../data/storage';
import {
  PLAN_MONTHS,
  dayNumber,
  earnedBadges,
  estimateDeposit,
  evaluatePosition,
  frequencyLabel,
  isCompleted,
  monthNumber,
  nextStage,
  swapIncome,
  treeStage,
  yearNumber,
} from '../../domain';
import type { TreeMood } from '../../components/Tree';
import { Tree } from '../../components/Tree';
import { longDate, num, parseIsoDate, pct, shortDate, signedYen, yen } from '../../format';

interface Props {
  data: AppData;
  settings: Settings;
  today: Date;
  mood: TreeMood;
  message: string;
  onCheckin: () => void;
  onReview: () => void;
  onTapTree: () => void;
}

export function stageMessage(monthNo: number): string {
  switch (treeStage(monthNo).id) {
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
      return '10年。みのりの木になりました';
  }
}

function MonthGrid({ monthNo }: { monthNo: number }) {
  return (
    <div className="month-grid" aria-label={`120ヶ月のうち${monthNo}ヶ月`}>
      {Array.from({ length: PLAN_MONTHS }, (_, i) => (
        <span key={i} className={i < monthNo ? (i === monthNo - 1 ? 'on now' : 'on') : ''} />
      ))}
    </div>
  );
}

function Numbers({ record, settings }: { record: StoredRecord; settings: Settings }) {
  const tax = settings.taxPct / 100;
  const cost = record.cost ?? estimateDeposit(startOf(settings), parseIsoDate(record.date), settings.frequency, settings.amount);
  const pos = evaluatePosition({
    units: record.units,
    price: record.price,
    cost,
    swap: record.swapTotal,
    tax,
    swapUse: settings.swapUse,
    own: record.own,
  });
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
        <div className="sub">1日 {num(income.day)}円・1年 {num(income.year)}円(税引前の目安)</div>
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
          <span>スワップの合計(税引前)</span>
          <span>{yen(record.swapTotal)}</span>
        </div>
      </section>

      <section className="card">
        <div className="kv">
          <span>全部売ると(税引後)</span>
          <strong>{yen(pos.hand)}</strong>
        </div>
        <div className="kv">
          <span>{settings.swapUse === 'FUND' ? '自分で入れたお金' : '入れたお金'}</span>
          <span>{yen(pos.own)}</span>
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

/** 1月で、はじめてから1ヶ月以上たち、今年の点検がまだなら true */
export function isReviewSeason(data: AppData, today: Date, monthNo: number, completed: boolean): boolean {
  return today.getMonth() === 0 && monthNo > 1 && !completed && !data.reviews.some((r) => r.year === today.getFullYear());
}

export function HomeScreen({ data, settings, today, mood, message, onCheckin, onReview, onTapTree }: Props) {
  const start = startOf(settings);
  const monthNo = monthNumber(start, today);
  const days = dayNumber(start, today);
  const completed = isCompleted(start, today);
  const stage = treeStage(monthNo);
  const next = nextStage(monthNo);
  const record = latestRecord(data.records);
  const depositNow = estimateDeposit(start, today, settings.frequency, settings.amount);
  const badges = earnedBadges({
    monthNo,
    completed,
    records: data.records,
    reviews: data.reviews,
    dropThreshold: settings.dropThresholdPct / 100,
  });

  return (
    <div className="screen home">
      <header className="topbar">
        <span className="brand">トルコリラマシーン</span>
      </header>

      <section className="tree-card">
        <div className="bubble">{message}</div>
        <button className="tree-button" onClick={onTapTree} aria-label="木にさわる">
          <Tree monthNo={monthNo} mood={mood} />
        </button>
        <div className="stage">
          <span className="stage-name">{stage.name}</span>
          <span className="progress">
            {monthNo === 0 ? 'はじまる前' : completed ? '完成' : `${monthNo} / ${PLAN_MONTHS} ヶ月目`}
          </span>
        </div>
        {next && monthNo > 0 && <div className="next">あと {next.inMonths}ヶ月で「{next.stage.name}」</div>}
        <MonthGrid monthNo={monthNo} />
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

      {isReviewSeason(data, today, monthNo, completed) && (
        <button className="card season" onClick={onReview}>
          <strong>1月は、年に1回の点検の月です</strong>
          <span>スワップの目安を確かめて、AIに10年後の予想を聞いてみましょう ›</span>
        </button>
      )}

      {record ? (
        <Numbers record={record} settings={settings} />
      ) : (
        <section className="card empty">
          <p>
            らくつむのアプリの数字を写すと、ここに「木がくれる実」が出ます。
          </p>
        </section>
      )}

      {badges.length > 0 && (
        <section className="badges">
          {badges.map((b) => (
            <span key={b.id} className="badge" title={b.description}>
              ★ {b.name}
            </span>
          ))}
        </section>
      )}

      <footer className="foot">
        表示は入力した数字と一定の仮定にもとづく試算で、将来を約束するものではありません。売買をすすめるものではありません。
      </footer>
    </div>
  );
}
