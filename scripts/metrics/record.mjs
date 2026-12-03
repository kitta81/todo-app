// CI 用スクリプト: カバレッジ付きでテストを実行し、結果を metrics 履歴へ追記する。
// 使い方: node scripts/metrics/record.mjs --sha <commit sha> --history <history.json のパス>
// 追記ロジック自体は history.mjs の純粋関数に切り出してあり、ここは I/O のみを行う。
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appendEntry, buildEntry, parseHistory } from './history.mjs';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    args[argv[i].replace(/^--/, '')] = argv[i + 1];
  }
  return args;
}

const { sha, history: historyPath } = parseArgs(process.argv.slice(2));
if (!sha || !historyPath) {
  console.error('usage: node scripts/metrics/record.mjs --sha <sha> --history <path>');
  process.exit(1);
}

const workDir = mkdtempSync(join(tmpdir(), 'todo-metrics-'));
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
