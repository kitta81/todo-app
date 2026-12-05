import { version as appVersion } from '../../package.json';

// Sentry への接続基盤。DSN は環境変数で注入し、未設定ならエラー監視自体を
// 無効化する（@sentry/react は読み込まない）。設定時のみ動的 import して
// 初期化する（Supabase 連携と同じパターン。design.md §8 参照）

// Sentry.init に渡すオプションのうち、このアプリで固定する部分。
// 捕捉範囲はエラーのみとし、パフォーマンス計測（トレース）と
// セッションリプレイは有効化しない
export interface SentryInitOptions {
  dsn: string;
  release: string;
  tracesSampleRate: number;
}

export function buildSentryOptions(dsn: string): SentryInitOptions {
  return {
    dsn,
    release: appVersion,
    tracesSampleRate: 0,
  };
}

function readDsn(): string | null {
  const dsn: unknown = import.meta.env.VITE_SENTRY_DSN;
  if (typeof dsn !== 'string' || dsn === '') return null;
  return dsn;
}

export function isSentryConfigured(): boolean {
  return readDsn() !== null;
}

let initPromise: Promise<boolean> | null = null;

// Sentry の初期化（シングルトン）。未設定なら何も読み込まず false を返す。
// 読み込みや初期化に失敗した場合も false を返し、キャッシュを破棄して
// 次回の呼び出しで再試行できるようにする
export function initSentry(): Promise<boolean> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const dsn = readDsn();
    if (dsn === null) return false;
    try {
      const Sentry = await import('@sentry/react');
      Sentry.init(buildSentryOptions(dsn));
      return true;
    } catch {
      initPromise = null;
      return false;
    }
  })();
  return initPromise;
}
