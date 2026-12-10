// テンプレート初期化スクリプトの置換ロジック（純粋関数群）。
// CLI（scripts/init/run.mjs）から使われる。I/O は持たず、単体テストで検証する。
//
// 置換の対象は「新しいアプリ名・表示名から機械的に決まる箇所」だけに絞る。
// それ以外の差し替え（環境変数や接続先、アイコン等）は docs/template.md の
// チェックリストで人手（またはエージェント）が行う。

const APP_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

/**
 * アプリ名（kebab-case）と表示名から、ファイルごとの置換計画を作る。
 * 返り値は { path, replacements: [{ from, to }] } の配列。
 * アプリ名が kebab-case でない場合、表示名が空の場合はエラーを投げる。
 */
export function planReplacements({ appName, displayName }) {
  if (typeof appName !== 'string' || !APP_NAME_PATTERN.test(appName)) {
    throw new Error(`アプリ名は kebab-case で指定してください: ${appName}`);
  }
  if (typeof displayName !== 'string' || displayName.trim() === '') {
    throw new Error('表示名が空です');
  }
  return [
    {
      path: 'package.json',
      replacements: [{ from: '"name": "todo-app"', to: `"name": "${appName}"` }],
    },
    {
      // package-lock.json の name（トップレベルと packages[""] の2箇所）も
      // package.json と揃えないと npm ci の整合性チェックで失敗するため、同時に置換する
      path: 'package-lock.json',
      replacements: [{ from: '"name": "todo-app"', to: `"name": "${appName}"` }],
    },
    {
      path: 'index.html',
      replacements: [{ from: 'TODOアプリ', to: displayName }],
    },
    {
      path: 'README.md',
      replacements: [{ from: 'TODOアプリ', to: displayName }],
    },
    {
      path: 'release-please-config.json',
      replacements: [{ from: '"package-name": "todo-app"', to: `"package-name": "${appName}"` }],
    },
    {
      path: 'vite.config.ts',
      replacements: [
        { from: '/todo-app/', to: `/${appName}/` },
        { from: 'TODOアプリ', to: displayName },
      ],
    },
    {
      // baseURL と webServer.url に含まれるパス部分を置換する。
      // ポート番号の変更に影響を受けないよう、パス部分のみを対象とする。
      // baseURL と webServer.url は同じパスを含むので、1つの置換で両方カバーする。
      path: 'playwright.config.ts',
      replacements: [{ from: '/todo-app/', to: `/${appName}/` }],
    },
    {
      // SITES は todo-app が監視したいサイトの集合で、新しいアプリでは
      // 自分の公開サイトだけを初期値とする。追加で監視したいサイトがあれば
      // 作成後に SITES へ手動で追加する。配列全体を1つの置換で差し替える。
      path: 'scripts/uptime/check.mjs',
      replacements: [
        {
          from: `export const SITES = [
  { name: 'todo-app', url: 'https://kitta81.github.io/todo-app/' },
  { name: 'muse-showcase', url: 'https://kitta81.github.io/muse-showcase/' },
  { name: 'todo-dev-dashboard', url: 'https://kitta81.github.io/todo-dev-dashboard/' },
];`,
          to: `export const SITES = [
  { name: '${appName}', url: 'https://kitta81.github.io/${appName}/' },
];`,
        },
      ],
    },
  ];
}

/**
 * 文字列に置換を順に適用した結果を返す（元の文字列は変更しない）。
 * - from が出現する箇所はすべて置換する
 * - from が見つからなかった置換は missing に from を集めて報告し、適用しない
 * 返り値は { content, replacedCount, missing }。
 */
export function applyReplacements(content, replacements) {
  // 改行コードを LF に統一する。Windows の autocrlf で CRLF になった
  // ファイルでも、テンプレートリテラル（LF）の置換対象と一致させるため。
  // このリポジトリの正は LF（.editorconfig の end_of_line = lf）なので、
  // 書き戻し時に LF になるのは意図どおり。
  let current = content.replace(/\r\n/g, '\n');
  let replacedCount = 0;
  const missing = [];
  for (const { from, to } of replacements) {
    if (!current.includes(from)) {
      missing.push(from);
      continue;
    }
    const parts = current.split(from);
    replacedCount += parts.length - 1;
    current = parts.join(to);
  }
  return { content: current, replacedCount, missing };
}
