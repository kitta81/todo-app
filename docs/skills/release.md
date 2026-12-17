# スキル: リリース手順

TODOアプリのリリース手順書。方針は [AGENTS.md](../../AGENTS.md) の「リリース方針」を参照。

## 仕組み

- バージョンと CHANGELOG は release-please が管理する。手動で `package.json` のバージョンを変えたり、タグを打ったりしない
- コミットメッセージの種別プレフィックス（`feat:` / `fix:` 等）から、release-please が次のバージョンと変更履歴を組み立てる
  - 設定: `release-please-config.json` / 状態: `.release-please-manifest.json`
- release-please のワークフロー（`.github/workflows/release-please.yml`）は、既定の `GITHUB_TOKEN` で動作する。専用 GitHub App の秘密鍵（pem）のアップロードや、`APP_ID` / `APP_PRIVATE_KEY` シークレットの登録は不要
  - 前提: リポジトリ設定「Allow GitHub Actions to create and approve pull requests」が有効であること。無効だと `GITHUB_TOKEN` でリリースPRを作成できず、ワークフローが失敗する
  - `GITHUB_TOKEN` で作成されたPRでは、仕様上 CI ワークフローが自動起動しない。リリース自動マージ側が `GITHUB_TOKEN` ではない認証情報（kitta81-muse の PAT）でリリースPRのブランチへ空コミットを push して CI を起動する（`GITHUB_TOKEN` による push でも CI は起動しないため、空コミットの push に `GITHUB_TOKEN` は使わない）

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

- リリースPRに CI が付いていない場合: `GITHUB_TOKEN` で作られた PR は、仕様上ワークフローが自動起動しない。リリース自動マージ側が kitta81-muse の PAT で空コミットを push して CI を起動するので、その処理が動いたかを確認する。手動で起動したい場合は、`GITHUB_TOKEN` ではない認証情報でリリースPRのブランチへ空コミットを push する（`GITHUB_TOKEN` による push では CI は起動しない）
- release-please のワークフロー自体が失敗する場合: Actions のログでエラーを確認する。PR 作成が許可されていない旨のエラー（「GitHub Actions is not permitted to create or approve pull requests」等）なら、リポジトリ設定「Allow GitHub Actions to create and approve pull requests」が無効になっているので、有効化する
