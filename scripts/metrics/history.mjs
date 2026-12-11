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
 * 履歴の末尾（最新の記録）のカバレッジからバッジ内容を作る。
 * 現在実行中のエントリではなく履歴の末尾を使うことで、過去のワークフローの
 * 再実行や完了順の前後があっても、バッジには常に最新の履歴データが反映される。
 * 履歴が空の場合や末尾の coverage が null の場合は unknown とする。
 */
export function buildBadgeFromHistory(history) {
  const latest = history[history.length - 1];
  return buildBadge(latest?.coverage ?? null);
}

/**
 * カバレッジから shields エンドポイント形式のバッジ内容を作る。
 * バッジの色は lines カバレッジで決める（90%以上は 90% ゲート達成の brightgreen）。
 * coverage が null の場合は unknown とする（不明な値を 0% と表示しないため）。
 */
export function buildBadge(coverage) {
  if (
    coverage === null ||
    coverage === undefined ||
    typeof coverage.lines !== 'number' ||
    !Number.isFinite(coverage.lines)
  ) {
    return { schemaVersion: 1, label: 'coverage', message: 'unknown', color: 'lightgrey' };
  }
  const lines = round1(coverage.lines);
  const color = lines >= 90 ? 'brightgreen' : lines >= 80 ? 'yellow' : 'red';
  return { schemaVersion: 1, label: 'coverage', message: `${lines}%`, color };
}

/**
 * Vitest のテスト集計とカバレッジ集計（coverage-summary.json の内容）から
 * 履歴エントリを組み立てる。カバレッジ集計が無い場合、または4項目の pct の
 * いずれかが欠けている場合は、coverage を null にする（不明な値を 0 で
 * 埋めると、履歴グラフに実在しない 0% が記録されてしまうため）。
 * カバレッジの値は小数第1位までに丸める。
 */
export function buildEntry({ date, sha, testSummary, coverageSummary, source }) {
  const total = coverageSummary?.total;
  const pcts = total
    ? {
        statements: total.statements?.pct,
        branches: total.branches?.pct,
        functions: total.functions?.pct,
        lines: total.lines?.pct,
      }
    : null;
  const hasAllPcts =
    pcts !== null &&
    Object.values(pcts).every((value) => typeof value === 'number' && Number.isFinite(value));
  return {
    date: toIsoSecond(date),
    sha,
    tests: testSummary.numTotalTests,
    coverage: hasAllPcts
      ? {
          statements: round1(pcts.statements),
          branches: round1(pcts.branches),
          functions: round1(pcts.functions),
          lines: round1(pcts.lines),
        }
      : null,
    source,
  };
}
