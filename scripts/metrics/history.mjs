// テスト数・カバレッジ履歴（metrics/history.json）の読み込みと追記を行う純粋関数群。
// CI（scripts/metrics/record.mjs）から使われる。I/O は持たず、単体テストで検証する。

function round1(value) {
  return Math.round(value * 10) / 10;
}

function toIsoSecond(date) {
  const d = date instanceof Date ? date : new Date(date);
  return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * 履歴ファイルの内容（JSON文字列）をエントリの配列に変換する。
 * ファイルがまだ無いケースとして、空文字列は空配列として扱う。
 * 配列でない JSON はデータ破損とみなしてエラーを投げる。
 */
export function parseHistory(text) {
  if (!text || text.trim() === '') {
    return [];
  }
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) {
    throw new Error('metrics history must be a JSON array');
  }
  return parsed;
}

/**
 * 履歴の末尾にエントリを追加した新しい配列を返す（元の配列は変更しない）。
 * 同じ sha のエントリが既にある場合は、重複を避けて履歴をそのまま返す。
 */
export function appendEntry(history, entry) {
  if (history.some((existing) => existing.sha === entry.sha)) {
    return history;
  }
  return [...history, entry];
}

/**
 * Vitest のテスト集計とカバレッジ集計（coverage-summary.json の内容）から
 * 履歴エントリを組み立てる。カバレッジ集計が無い場合は coverage を null にする。
 * カバレッジの値は小数第1位までに丸める。
 */
export function buildEntry({ date, sha, testSummary, coverageSummary, source }) {
  return {
    date: toIsoSecond(date),
    sha,
    tests: testSummary.numTotalTests,
    coverage: coverageSummary
      ? {
          statements: round1(coverageSummary.total.statements.pct),
          branches: round1(coverageSummary.total.branches.pct),
          functions: round1(coverageSummary.total.functions.pct),
          lines: round1(coverageSummary.total.lines.pct),
        }
      : null,
    source,
  };
}
