# スキル: リリース手順

TODOアプリのリリース手順書。方針は [AGENTS.md](../../AGENTS.md) の「リリース方針」を参照。

## 仕組み

- バージョンと CHANGELOG は release-please が管理する。手動で `package.json` のバージョンを変えたり、タグを打ったりしない
- コミットメッセージの種別プレフィックス（`feat:` / `fix:` 等）から、release-please が次のバージョンと変更履歴を組み立てる
  - 設定: `release-please-config.json` / 状態: `.release-please-manifest.json`
- release-please のワークフロー（`.github/workflows/release-please.yml`）は、専用 GitHub App「kitta81-release-please」のトークン（`actions/create-github-app-token` で発行）で動作する。そのためリリースPRでも CI が自動で起動する
  - App の認証情報はリポジトリシークレット `APP_ID` / `APP_PRIVATE_KEY` に登録されている

## リリースPRが出たら

リリースPRのタイトルは `chore(main): release todo-app X.Y.Z` の形式。

- [ ] 変更履歴（CHANGELOG の差分）が、実際にマージされた feat/fix と一致しているか確認する
- [ ] バージョンの上がり方が妥当か確認する（feat があればマイナー、fix のみならパッチ）
- [ ] CI が全て成功していることを確認する
- [ ] CI が全て成功し、未resolveのGeminiスレッドがなければ、承認なしでマージする（自動マージ。cron: release-auto-merge が担当する）。条件を満たさないものはマージせず止まって報告する

## マージ後

- [ ] GitHub Release が公開されたことを確認する（タグは `todo-app-vX.Y.Z` 形式、ドラフトでないこと）
- [ ] GitHub Pages へのデプロイが成功し、本番サイトに反映されたことを確認する

## トラブルシューティング

- リリースPRに CI が付いていない場合: App トークンではなく `GITHUB_TOKEN` で作られた PR は、仕様上ワークフローが起動しない。その場合は PR を一度 close して reopen すると CI が起動する（恒常対策は App トークン方式への移行で実施済み）
- release-please のワークフロー自体が失敗する場合: Actions のログで、トークン発行ステップと release-please ステップのどちらで落ちたかを確認する。トークン発行で落ちる場合は App の秘密鍵（シークレット `APP_PRIVATE_KEY`）の不整合を疑う
