// CI 用スクリプト: 監視対象サイトを curl で確認し、結果に応じて
// 死活監視 Issue の作成・復旧クローズを行う。
// 使い方: GH_TOKEN と GITHUB_REPOSITORY（owner/repo）を環境変数で渡して実行する。
// 判定ロジック自体は check.mjs の純粋関数に切り出してあり、ここは I/O のみを行う。
import { spawnSync } from 'node:child_process';
import { SITES, decideAction, describeResult, findOpenIssueForSite } from './check.mjs';

const TIMEOUT_SECONDS = 15;

const token = process.env.GH_TOKEN;
const repository = process.env.GITHUB_REPOSITORY;
if (!token || !repository) {
  console.error('GH_TOKEN and GITHUB_REPOSITORY are required');
  process.exit(1);
}
const apiBase = `https://api.github.com/repos/${repository}`;

async function api(path, options = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!response.ok) {
    throw new Error(`GitHub API ${options.method ?? 'GET'} ${path} failed: HTTP ${response.status}`);
  }
  return response.status === 204 ? null : response.json();
}

/** サイトを curl で確認し、{ status, error } のチェック結果を返す */
function checkSite(site) {
  const run = spawnSync(
    'curl',
    ['-s', '-o', '/dev/null', '-w', '%{http_code}', '--max-time', String(TIMEOUT_SECONDS), site.url],
    { encoding: 'utf8' },
  );
  if (run.error) {
    // curl 自体が起動できなかった場合（コマンド不在など）。status は null になる
    return { status: null, error: run.error.message };
  }
  if (run.status === 0) {
    return { status: Number(run.stdout.trim()), error: null };
  }
  // curl の終了コード 28 がタイムアウト。それ以外は接続エラーとして扱う
  return { status: null, error: run.status === 28 ? 'timeout' : `curl exit ${run.status}` };
}

const checkedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

// ラベル uptime が付いた open Issue を取得する（PR は除外する）。
// 取得に失敗した場合は、その状態で Issue を作ると二重作成になりかねないため、
// ログを残して異常終了する（次回の実行で再試行される）。
let openIssues;
try {
  const fetched = await api('/issues?state=open&labels=uptime&per_page=100');
  if (!Array.isArray(fetched)) {
    throw new Error('unexpected response for open issues');
  }
  openIssues = fetched.filter((issue) => !issue.pull_request);
} catch (error) {
  console.error(`failed to fetch open issues: ${error.message}`);
  process.exit(1);
}

let failed = false;
for (const site of SITES) {
  const result = checkSite(site);
  const openIssue = findOpenIssueForSite(openIssues, site);
  const action = decideAction({ site, result, openIssue, checkedAt });
  console.log(`${site.name}: ${describeResult(result)} -> ${action.type}`);
  try {
    if (action.type === 'create') {
      const created = await api('/issues', {
        method: 'POST',
        body: JSON.stringify({ title: action.title, body: action.body, labels: action.labels }),
      });
      console.log(`  created issue #${created.number}`);
    } else if (action.type === 'close') {
      await api(`/issues/${action.issueNumber}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: action.comment }),
      });
      await api(`/issues/${action.issueNumber}`, {
        method: 'PATCH',
        body: JSON.stringify({ state: 'closed', state_reason: 'completed' }),
      });
      console.log(`  closed issue #${action.issueNumber}`);
    }
  } catch (error) {
    // Issue の操作に失敗したサイトがあっても、残りのサイトの確認は続ける
    failed = true;
    console.error(`  failed to apply action for ${site.name}: ${error.message}`);
  }
}

if (failed) {
  process.exit(1);
}
