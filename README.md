# TODOアプリ

React + Vite で作ったシンプルなTODOアプリ。データ保存なし（ブラウザのメモリ上のみ）。

## 開発
最初に依存関係をインストールしてください。

- `npm ci` — 依存関係のインストール（初回のみ）
- `npm run dev` — 開発サーバー
- `npm test` — テスト（Vitest + React Testing Library）
- `npm run build` — ビルド（`dist/` に出力）

## CI/CD
- PR 作成時：GitHub Actions（CI）がテストとビルドを実行
- main へのマージ時：GitHub Pages へ自動デプロイ
