// テンプレート初期化スクリプト（I/O 担当）。
// 使い方: node scripts/init/run.mjs --name <アプリ名（kebab-case）> --title <表示名> [--dry-run]
// 置換ロジック自体は init.mjs の純粋関数に切り出してあり、ここはファイルの読み書きのみを行う。
// 置換できない項目（環境変数や接続先など）は docs/template.md のチェックリストを参照すること。
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyReplacements, planReplacements } from './init.mjs';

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

const args = parseArgs(process.argv.slice(2));
const appName = args.name;
const displayName = args.title;
const dryRun = args['dry-run'] === true;
if (typeof appName !== 'string' || typeof displayName !== 'string') {
  console.error(
    'usage: node scripts/init/run.mjs --name <アプリ名（kebab-case）> --title <表示名> [--dry-run]',
  );
  process.exit(1);
}

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const plan = planReplacements({ appName, displayName });

// まず全ファイル分の置換を計算し、対象が見つからないファイルが1つでもあれば
// 書き込まずに中断する（中途半端に初期化された状態を作らないため）。
const results = [];
let hasMissing = false;
for (const target of plan) {
  const filePath = join(repoRoot, target.path);
  const original = readFileSync(filePath, 'utf8');
  const result = applyReplacements(original, target.replacements);
  if (result.missing.length > 0) {
    hasMissing = true;
    for (const from of result.missing) {
      console.error(`警告: ${target.path} に置換対象が見つかりません: ${from}`);
    }
  }
  results.push({ target, filePath, result });
}

if (hasMissing) {
  console.error(
    '置換対象が見つからないファイルがあるため、処理を中断しました。ファイルは変更されていません。リポジトリの現行内容と合っているか確認してください。',
  );
  process.exit(1);
}

for (const { target, filePath, result } of results) {
  if (result.replacedCount > 0 && !dryRun) {
    writeFileSync(filePath, result.content);
  }
  console.log(
    `${target.path}: ${result.replacedCount} 箇所を置換${dryRun ? '（dry-run のため未書き込み）' : ''}`,
  );
}

console.log('');
console.log('残りの差し替えは docs/template.md のチェックリストに従って行ってください。');
