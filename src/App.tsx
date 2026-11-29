import { useEffect, useMemo, useState } from 'react';
import type { AppData, Settings, StoredRecord } from './data/storage';
import { defaultSettings, latestRecord, loadData, saveData, startOf, upsertRecord, upsertReview } from './data/storage';
import type { TreeMood } from './components/Tree';
import { HomeScreen, stageMessage } from './features/home/HomeScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { CheckinSheet } from './features/checkin/CheckinSheet';
import { OutlookScreen } from './features/outlook/OutlookScreen';
import { ReviewScreen } from './features/review/ReviewScreen';
import { BackupCard } from './features/settings/BackupCard';
import { monthNumber } from './domain';
import { isoDate } from './format';

const VISIT_GREETINGS = ['会いに来てくれて、うれしい!', 'また会えたね', '今日も、ゆっくり育っています', '来てくれて、ありがとう'];
const TAP_GREETINGS = ['えへへ', 'くすぐったい', 'のんびり育ってるよ', '10年後が楽しみだね'];

/** アプリを開いた時点で、今日はじめて来たかどうかを決める(放っておいても弱らない) */
function initialVisit(data: AppData, today: Date): boolean {
  return !data.lastVisit || data.lastVisit.slice(0, 10) !== isoDate(today);
}

export function App() {
  const today = useMemo(() => new Date(), []);
  const [data, setData] = useState<AppData>(() => loadData());
  const [firstVisitToday] = useState(() => initialVisit(data, today));
  const [view, setView] = useState<'home' | 'outlook' | 'review' | 'settings'>('home');
  const [checkin, setCheckin] = useState(false);
  const [mood, setMood] = useState<TreeMood>(firstVisitToday ? 'happy' : 'calm');
  const [message, setMessage] = useState<string | null>(
    firstVisitToday ? VISIT_GREETINGS[today.getDate() % VISIT_GREETINGS.length] : null,
  );

  const update = (next: AppData) => {
    setData(next);
    saveData(next);
  };

  // 来た日時を記録する
  useEffect(() => {
    update({ ...data, lastVisit: new Date().toISOString() });
    // 開いたときに1回だけ
  }, []);

  // 喜んだあとは、しばらくして落ち着く
  useEffect(() => {
    if (mood !== 'happy') return;
    const t = setTimeout(() => {
      setMood('calm');
      setMessage(null);
    }, 6000);
    return () => clearTimeout(t);
  }, [mood, message]);

  const cheer = (msg: string) => {
    setMood('happy');
    setMessage(msg);
  };

  if (!data.disclaimerAccepted || !data.settings) {
    return (
      <SettingsScreen
        initial={data.settings ?? defaultSettings(today)}
        firstRun
        onSave={(s) => {
          update({ ...data, settings: s, disclaimerAccepted: true });
          cheer('植えてくれて、ありがとう!');
        }}
        backup={
          <BackupCard
            data={data}
            importOnly
            onExported={() => {}}
            onImport={(d) => {
              update({ ...d, lastVisit: new Date().toISOString() });
              cheer('おかえりなさい!');
            }}
          />
        }
      />
    );
  }

  const settings: Settings = data.settings;
  const monthNo = monthNumber(startOf(settings), today);
  const calmMood: TreeMood = monthNo === 0 ? 'sleep' : 'calm';

  return (
    <>
      <div className="with-tabs">
        {view === 'home' && (
          <HomeScreen
            data={data}
            settings={settings}
            today={today}
            mood={mood === 'happy' ? 'happy' : calmMood}
            message={message ?? stageMessage(monthNo)}
            onCheckin={() => setCheckin(true)}
            onReview={() => {
              setView('review');
              window.scrollTo(0, 0);
            }}
            onTapTree={() => cheer(TAP_GREETINGS[Math.floor(Math.random() * TAP_GREETINGS.length)])}
          />
        )}
        {view === 'outlook' && (
          <OutlookScreen
            data={data}
            settings={settings}
            today={today}
            onSaveAiView={(v) => update({ ...data, aiView: v })}
            onResetAiView={() => {
              const { aiView: _old, ...rest } = data;
              void _old;
              update(rest);
            }}
          />
        )}
        {view === 'review' && (
          <ReviewScreen
            data={data}
            settings={settings}
            today={today}
            onSave={(r) => {
              update({ ...data, reviews: upsertReview(data.reviews, r) });
              cheer('点検してくれて、ありがとう!');
            }}
          />
        )}
        {view === 'settings' && (
          <SettingsScreen
            key={JSON.stringify(settings)}
            initial={settings}
            firstRun={false}
            onSave={(s) => {
              update({ ...data, settings: s });
              setView('home');
            }}
            backup={
              <BackupCard
                data={data}
                onExported={(at) => update({ ...data, lastExport: at })}
                onImport={(d) => update({ ...d, lastVisit: new Date().toISOString() })}
              />
            }
          />
        )}
      </div>
      <nav className="tabs" aria-label="画面の切り替え">
        {(
          [
            ['home', '🌱', 'ホーム'],
            ['outlook', '🔭', '見通し'],
            ['review', '📋', 'AI点検'],
            ['settings', '⚙', '設定'],
          ] as const
        ).map(([v, icon, label]) => (
          <button
            key={v}
            className={view === v ? 'on' : ''}
            aria-current={view === v ? 'page' : undefined}
            onClick={() => {
              setView(v);
              window.scrollTo(0, 0);
            }}
          >
            <span aria-hidden="true">{icon}</span>
            {label}
          </button>
        ))}
      </nav>
      {checkin && (
        <CheckinSheet
          settings={settings}
          previous={latestRecord(data.records)}
          onClose={() => setCheckin(false)}
          onSave={(r: StoredRecord) => {
            update({ ...data, records: upsertRecord(data.records, r) });
            setCheckin(false);
            cheer('記録してくれて、ありがとう!');
          }}
        />
      )}
    </>
  );
}
