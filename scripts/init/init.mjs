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
      // baseURL と webServer.url は同じ文字列なので、1つの置換で両方カバーする。
      // 置き忘れると新しいアプリの E2E が誤ったプレビューパスを見に行く。
      path: 'playwright.config.ts',
      replacements: [
        { from: 'http://localhost:4173/todo-app/', to: `http://localhost:4173/${appName}/` },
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
  let current = content;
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
