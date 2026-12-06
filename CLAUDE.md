# CLAUDE.md — 入口の案内

このリポジトリの作業ルールの本体は [AGENTS.md](AGENTS.md) と [docs/skills/](docs/skills/) にあります。このファイルは Claude Code 向けの入口で、ルール自体は持ちません（二重管理を避けるため）。

作業を始める前に、必ず次を行ってください。

1. [AGENTS.md](AGENTS.md) を読み、ルールに従う
2. タスクに応じたスキル文書（[docs/skills/](docs/skills/)）を読む。機能追加・変更は feature-development.md、レビュー対応は review-response.md、リリースは release.md、振り返りは retrospective.md
3. 機能仕様の正は [docs/spec.md](docs/spec.md)、設計の正は [docs/design.md](docs/design.md)

主なコマンド（詳細は AGENTS.md の「プロジェクト概要」）:

- `npm run dev` — 開発サーバー
- `npm run typecheck` — 型チェック
- `npm test` — 単体テスト
- `npm run test:coverage` — カバレッジ付きテスト（ゲート判定は終了コードで行い、パイプしない）
- `npm run lint` — ESLint
- `npm run build` — ビルド
