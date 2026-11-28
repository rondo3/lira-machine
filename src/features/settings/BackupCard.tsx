// データの控え(書き出し・読み込み)。データはこの端末の中にしかないため、ときどき控えを作っておく。

import { useRef, useState } from 'react';
import type { AppData } from '../../data/storage';
import { downloadBackup, parseBackup } from '../../data/backup';
import { isoDate, shortDate } from '../../format';

interface Props {
  data: AppData;
  /** 初回設定の画面では、読み込み(戻す)だけを出す */
  importOnly?: boolean;
  onExported: (at: string) => void;
  onImport: (data: AppData) => void;
}

export function BackupCard({ data, importOnly, onExported, onImport }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const doExport = () => {
    const now = new Date();
    downloadBackup({ ...data, lastExport: now.toISOString() }, now);
    onExported(now.toISOString());
    setMsg({ kind: 'ok', text: '控えのファイルを保存しました。パソコンやクラウドなど、別の場所にも置いておくと安心です。' });
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 2_000_000) {
      setMsg({ kind: 'error', text: 'ファイルが大きすぎます。このアプリの控えのファイルを選んでください。' });
      return;
    }
    const r = parseBackup(await f.text());
    if (fileRef.current) fileRef.current.value = '';
    if (!r.ok) {
      setMsg({ kind: 'error', text: r.error });
      return;
    }
    const when = r.exportedAt ? `${shortDate(isoDate(new Date(r.exportedAt)))}に書き出した` : '';
    const ok = window.confirm(
      `${when}控えを読み込みます。\n記録 ${r.data.records.length}件・点検 ${r.data.reviews.length}件\n\nいまのデータは、この控えの内容に置き換わります。よろしいですか?`,
    );
    if (!ok) return;
    onImport(r.data);
    setMsg({ kind: 'ok', text: '控えから読み込みました。' });
  };

  return (
    <section className="card">
      <h2>{importOnly ? '前の控えから戻す' : 'データの控え'}</h2>
      {importOnly ? (
        <p className="note">機種変更などで、前に書き出した控えのファイルがあれば、そこから戻せます。</p>
      ) : (
        <p className="note">
          記録は、この端末のブラウザの中にだけ保存されています。ブラウザのデータを消すと記録も消えるので、ときどき控えのファイルを書き出しておきましょう。
          <br />
          {data.lastExport ? `最後に書き出した日:${shortDate(isoDate(new Date(data.lastExport)))}` : 'まだ一度も書き出していません。'}
        </p>
      )}
      <div className="copy-row" style={{ marginTop: 10 }}>
        {!importOnly && (
          <button className="secondary" onClick={doExport}>
            控えを書き出す
          </button>
        )}
        <button className="secondary" onClick={() => fileRef.current?.click()}>
          控えから読み込む
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      {msg && <p className={msg.kind === 'error' ? 'warn-text' : 'note'} style={{ marginTop: 8 }}>{msg.text}</p>}
      <p className="note" style={{ marginTop: 8 }}>
        控えのファイルには、はじめた月・積立額・記録した数字・点検の結論とメモが入ります。名前や口座番号は入りません。
      </p>
    </section>
  );
}
