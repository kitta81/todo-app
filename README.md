# TODOアプリ

React + Vite + TypeScript で作ったシンプルなTODOアプリ。タスクはブラウザの localStorage に保存され、再読み込み後も残ります。

## 開発
最初に依存関係をインストールしてください。

- `npm ci` — 依存関係のインストール（初回のみ）
- `npm run dev` — 開発サーバー
- `npm run typecheck` — 型チェック（tsc）
- `npm test` — テスト（Vitest + React Testing Library）
- `npm run test:coverage` — カバレッジ付きテスト
- `npm run build` — ビルド（`dist/` に出力）

## CI/CD
- PR 作成時：GitHub Actions（CI）が型チェック・カバレッジ付きテスト・ビルドを実行し、カバレッジレポートをアーティファクトに保存
- main へのマージ時：GitHub Pages へ自動デプロイ
