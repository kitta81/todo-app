// 死活監視の判定ロジック（純粋関数群）。
// CI（scripts/uptime/run.mjs）から使われる。I/O は持たず、単体テストで検証する。
//
// チェック結果（result）の形式:
//   { status: number | null, error: string | null }
//   - status: curl で取得した HTTP ステータスコード。応答が無かった場合は null
//   - error: curl が失敗した場合の種別（'timeout' または `curl exit <code>`）。応答があった場合は null

/** 監視対象の公開サイト */
export const SITES = [
  { name: 'todo-app', url: 'https://kitta81.github.io/todo-app/' },
  { name: 'muse-showcase', url: 'https://kitta81.github.io/muse-showcase/' },
  { name: 'todo-dev-dashboard', url: 'https://kitta81.github.io/todo-dev-dashboard/' },
];

/** 死活監視の Issue に付けるラベル */
export const UPTIME_LABEL = 'uptime';

/** 正常なのは HTTP 200 のみ。それ以外（リダイレクト含む）と無応答はダウンとみなす */
export function isUp(result) {
  return result.status === 200;
}

/** チェック結果を Issue やログに表示する文字列にする */
export function describeResult(result) {
  if (result.status !== null) {
    return `HTTP ${result.status}`;
  }
  if (result.error === 'timeout') {
    return 'タイムアウト（15秒）';
  }
  return `接続エラー（${result.error}）`;
}

/**
 * open Issue の一覧から、そのサイト用に作られたものを探す。
 * Issue のタイトルにサイトの URL を含める規約で照合する（状態コードが
 * 変わっても同じサイトの Issue を見つけられるようにするため）。
 */
export function findOpenIssueForSite(openIssues, site) {
  return openIssues.find((issue) => issue.title.includes(site.url)) ?? null;
}

function buildIssueTitle(site, result) {
  return `[uptime] ${site.name} (${site.url}) が応答していません: ${describeResult(result)}`;
}

function buildIssueBody(site, result, checkedAt) {
  return [
    '死活監視（uptime ワークフロー）がダウンを検知しました。',
    '',
    `- 対象サイト: ${site.name}`,
    `- URL: ${site.url}`,
    `- 状態: ${describeResult(result)}`,
    `- 検知時刻: ${checkedAt}`,
    '',
    '復旧を確認したら、この Issue は自動でクローズされます。',
  ].join('\n');
}

function buildRecoveryComment(site, result, checkedAt) {
  return [
    '復旧を確認しました。',
    '',
    `- 対象サイト: ${site.name}`,
    `- URL: ${site.url}`,
    `- 状態: ${describeResult(result)}`,
    `- 確認時刻: ${checkedAt}`,
  ].join('\n');
}

/**
 * チェック結果と、そのサイト用の open Issue の有無から、取るべきアクションを決める。
 * - ダウン & Issue なし → { type: 'create', title, body, labels }
 * - ダウン & Issue あり → { type: 'none' }（重複を作らない）
 * - 正常 & Issue あり → { type: 'close', issueNumber, comment }
 * - 正常 & Issue なし → { type: 'none' }
 */
export function decideAction({ site, result, openIssue, checkedAt }) {
  if (!isUp(result)) {
    if (openIssue) {
      return { type: 'none' };
    }
    return {
      type: 'create',
      title: buildIssueTitle(site, result),
      body: buildIssueBody(site, result, checkedAt),
      labels: [UPTIME_LABEL],
    };
  }
  if (openIssue) {
    return {
      type: 'close',
      issueNumber: openIssue.number,
      comment: buildRecoveryComment(site, result, checkedAt),
    };
  }
  return { type: 'none' };
}
