// CI 用スクリプト: カバレッジ付きでテストを実行し、結果を metrics 履歴へ追記する。
// 使い方: node scripts/metrics/record.mjs --sha <commit sha> --history <history.json のパス>
// 追記ロジック自体は history.mjs の純粋関数に切り出してあり、ここは I/O のみを行う。
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { appendEntry, buildBadgeFromHistory, buildEntry, parseHistory } from './history.mjs';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) {
      continue;
    }
    const key = argv[i].slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      args[key] = next;
      i++;
    } else {
      args[key] = true;
    }
  }
  return args;
}

const { sha, history: historyPath } = parseArgs(process.argv.slice(2));
if (typeof sha !== 'string' || typeof historyPath !== 'string') {
  console.error('usage: node scripts/metrics/record.mjs --sha <sha> --history <path>');
  process.exit(1);
}

const workDir = mkdtempSync(join(tmpdir(), 'todo-metrics-'));
process.on('exit', () => {
  try {
    rmSync(workDir, { recursive: true, force: true });
  } catch {
    // クリーンアップの失敗で本来の終了コードを上書きしない
  }
});
const testResultPath = join(workDir, 'test-results.json');
const coverageDir = join(workDir, 'coverage');

const run = spawnSync(
  'npx',
  [
    'vitest',
    'run',
    '--coverage',
    '--coverage.reporter=json-summary',
    `--coverage.reportsDirectory=${coverageDir}`,
    '--reporter=default',
    '--reporter=json',
    `--outputFile=${testResultPath}`,
  ],
  { stdio: 'inherit' },
);
if (run.status !== 0) {
  // テストが失敗したコミットは履歴に残さない（main の異常としてワークフローを失敗させる）
  console.error(`vitest failed with status ${run.status}; metrics not recorded`);
  process.exit(run.status ?? 1);
}

const testSummary = JSON.parse(readFileSync(testResultPath, 'utf8'));
const coverageSummaryPath = join(coverageDir, 'coverage-summary.json');
const coverageSummary = existsSync(coverageSummaryPath)
  ? JSON.parse(readFileSync(coverageSummaryPath, 'utf8'))
  : null;

const history = parseHistory(existsSync(historyPath) ? readFileSync(historyPath, 'utf8') : '');
const entry = buildEntry({
  date: new Date(),
  sha,
  testSummary,
  coverageSummary,
  source: 'ci',
});
const next = appendEntry(history, entry);
if (next === history) {
  console.log(`entry for ${sha} already exists; skipped`);
} else {
  writeFileSync(historyPath, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`recorded: ${JSON.stringify(entry)}`);
}
// バッジは history.json の更新有無にかかわらず書き出す（既存エントリの
// スキップ時でも、badge.json が未生成の場合に備える）。
// 現在のエントリではなく更新後の履歴の末尾（最新の記録）を使う。
// 過去のワークフローを再実行したときに、その時点の古いカバレッジで
// バッジが上書きされてしまうのを防ぐため。
writeFileSync(
  join(dirname(historyPath), 'badge.json'),
  `${JSON.stringify(buildBadgeFromHistory(next), null, 2)}\n`,
);
