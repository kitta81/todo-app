# テンプレート利用ガイド

このリポジトリは、TODOアプリ本体であると同時に、React + Vite + TypeScript で新しいアプリを作るときの雛形（テンプレート）でもある。この文書は、雛形から新しいアプリを起こす手順と、差し替えが必要な箇所のチェックリストをまとめたもの。

設計上の位置づけは [design.md](design.md) の「テンプレートとしての利用」を参照。開発の進め方そのものは [AGENTS.md](../AGENTS.md) が正で、新しいアプリでもそのまま使う（アプリ固有の事情だけ差し替える。分離の考え方は AGENTS.md の「テンプレートとしての構成」を参照）。

## 手順

### 1. Template Repository から新しいリポジトリを作る

- このリポジトリを Template Repository として使うには、GitHub の Settings → General → 「Template repository」にチェックが入っている必要がある（未設定の場合はリポジトリのオーナーがブラウザで設定する）
- GitHub の「Use this template」→「Create a new repository」から、新しいアプリ名でリポジトリを作成する
- ブランチ保護、GitHub Actions の PR 作成許可、Gemini Code Assist の有効化など、リポジトリ設定はテンプレートに含まれないため、新リポジトリ側で再度設定する（このリポジトリの設定を正とする）。個別の注意点は次のとおり
  - **ブランチ保護**: このリポジトリと同じルールを設定する。設定時に「Require approvals」が既定で有効になることがあるが、PR 作成者本人がマージする運用では自分の PR をマージできなくなるため、外しておく（reading-log で実際に発生した）
  - **release-please（GITHUB_TOKEN 方式）**: 専用 GitHub App のインストールや、秘密鍵（pem）のアップロード、`APP_ID` / `APP_PRIVATE_KEY` シークレットの登録は不要。代わりに、リポジトリ設定 Settings → Actions → General の「Allow GitHub Actions to create and approve pull requests」を有効化する。これが無効だと `GITHUB_TOKEN` でリリースPRを作成できず、Release Please ワークフローが失敗する。なお `GITHUB_TOKEN` で作られたリリースPRでは CI が自動起動しないため、リリース自動マージ側が `GITHUB_TOKEN` ではない認証情報（kitta81-muse の PAT）で空コミットを push して CI を起動する（`GITHUB_TOKEN` による push では CI は起動しない）
  - **Gemini Code Assist**: GitHub App のインストール対象に追加するだけでは不十分で、Google Cloud の Developer Connect（プロジェクト Nature Remo、接続 gemini-code-assist-github）に新しいリポジトリへのリンクを別途作成する必要がある（リンク作成は Google Cloud プロジェクトの管理者が行う）。リンクがないと PR にレビューが付かない

### 2. 初期化スクリプトを実行する

機械的に決まる箇所（アプリ名と表示名に連動する文字列）は、初期化スクリプトで置換する。

```bash
node scripts/init/run.mjs --name <アプリ名（kebab-case）> --title <表示名>
```

- `--dry-run` を付けると、書き込まずに置換箇所数だけ確認できる
- 置換対象は次のファイルのみ。それ以外はチェックリストで差し替える
  - `package.json` の `name` と、`package-lock.json` の `name`（package.json と揃えるため）
  - `index.html` のタイトルと説明文中の表示名
  - `README.md` の表示名
  - `release-please-config.json` の `package-name`
  - `vite.config.ts` の `base` / PWA マニフェストの `start_url`・`scope`（パス部分）と表示名
  - `playwright.config.ts` の `baseURL` と `webServer.url`（プレビューのパス部分）
  - `scripts/uptime/check.mjs` の `SITES`（新しいアプリの公開サイト1件の配列に置換する）

### 3. チェックリストで残りを差し替える

スクリプトが触らない項目。該当しないもの（バックエンドを使わない等）は読み飛ばしてよい。

#### アプリの体裁

- [ ] `vite.config.ts` の PWA マニフェスト: `short_name`、説明文、`theme_color` 等を新しいアプリに合わせる（`name` とパスはスクリプトで置換済み）
- [ ] `public/` のアイコン（`icon-192.png`、`icon-512.png`、`icon-maskable-512.png`）を差し替える
- [ ] `README.md` の本文（機能紹介、開発手順の差分）を新しいアプリの内容に書き換える（見出しの表示名はスクリプトで置換済み）
- [ ] `package.json` の `version` を初期値（例: `0.1.0`）に戻し、`.release-please-manifest.json` のバージョンも合わせる。CHANGELOG.md は空にするか削除する

#### 保存データとアプリ固有コード

- [ ] localStorage のキー名を新しいアプリ用に変える（テーマの `todo-app-theme`、タスク保存キー等。`src/` 内を `todo-app` で検索して洗い出す）
- [ ] `src/domain/` の型・ロジック、`src/components/` の画面部品を新しいアプリのものに置き換える（土台部分の扱いは design.md 参照）
- [ ] Supabase の同期層（`src/domain/sync.ts`、`src/hooks/useCloudSync.ts`、競合ダイアログ `SyncConflictDialog`）は TODO のデータ形式に依存する部分で、そのままでは流用できない。流用できるのは認証基盤（`src/lib/` の Supabase クライアント、`useAuth`、ログイン UI）まで。同期を使う場合は新しいアプリのデータ形式で再実装し、使わない場合は同期層を削除する（判断と再実装方針は新しいアプリの design.md に残す）

#### 環境変数と接続先（すべて作り直す）

接続先はテンプレート元のプロジェクトを共有せず、新しいアプリ用に新規作成する。環境変数の意味と未設定時の振る舞いは `.env.example` を参照。

- [ ] Supabase: 新しいプロジェクトを作成し、`supabase/migrations/` のマイグレーションを適用する。Data API へのテーブル公開も忘れない（design.md §7.3）。認証の URL 設定（Site URL / Redirect URLs）を新しい公開 URL に合わせる
- [ ] Google ログインを使う場合: Google Cloud 側で新しい OAuth クライアントを作り、Supabase のプロバイダ設定に入れる
- [ ] GitHub リポジトリに接続情報を設定する: リポジトリ変数 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`、シークレット `VITE_SENTRY_DSN`
- [ ] Sentry: 新しいプロジェクト（React）を作成し、DSN を上記シークレットに登録する

#### 監視と計測

- [ ] 死活監視: `scripts/uptime/check.mjs` の `SITES` はスクリプトで新しいアプリの公開サイト1件に置換済み。追加で監視したいサイトがあれば `SITES` へ手動で追加する
- [ ] メトリクス履歴: `metrics/history.json`（main 側のシード）を空配列にする。metrics ブランチは初回実行時に作られるため、旧アプリの metrics ブランチを持ち込まない

#### 配信とプレビュー

- [ ] GitHub Pages の配信方式を決める。このリポジトリ（todo-app）は gh-pages ブランチ方式（deploy.yml が gh-pages ブランチへ配信）。GitHub Actions 方式（configure-pages / deploy-pages）を選ぶ場合は、deploy.yml をその方式のものに差し替える
- [ ] PR プレビュー（preview.yml）は gh-pages 方式が前提（pr-preview-action が gh-pages ブランチへ配信する仕組み）。Pages を GitHub Actions 方式にした場合はそのままでは使えないため、preview.yml を削除するか、プレビューの方式を再設計する

#### 依存関係の更新（Dependabot）

- Dependabot は新規リポジトリで有効化した直後に初回スキャンが走り、未適用の更新が一斉に PR 化される（reading-log では10件）。まとめて捌く前提でいること
- vite と @vitejs/plugin-react は dependabot.yml の `vite-stack` グループでまとめて更新する（plugin-react が peer として対応する vite のメジャーを要求し、同時更新が必須なため）。このグループは外さない
- TypeScript はサイドバイサイド構成（`typescript` の実体は互換パッケージ @typescript/typescript6、TS 7 本体は @typescript/native の alias）にしている。typescript-eslint が TS 7.1 以降の API に対応したら alias を外して通常の typescript@^7 に戻す。Dependabot の ignore は不要（経緯と判定条件は design.md「TypeScript のサイドバイサイド構成」と dependabot.yml のコメント参照）。テンプレートから作る新しいアプリにもこの構成がそのまま引き継がれる

#### 文書

- [ ] `docs/spec.md` を新しいアプリの仕様に書き換える
- [ ] `docs/design.md` のアプリ固有の記述を書き換える（土台の仕組みの記述は流用できる）
- [ ] `AGENTS.md` のアプリ固有の事情（「テンプレートとしての構成」で固有とされた節）を書き換える

### 4. 動作確認

- [ ] `npm ci` → `npm run typecheck` / `npm run lint` / `npm run test:coverage` が成功する
- [ ] `npm run build` が成功し、プレビューで表示とタイトルを確認する
- [ ] GitHub Pages を有効化し、初回デプロイが成功する
- [ ] 最初の変更を Issue → PR の流れで入れてみて、CI・プレビュー・レビューの一連が回ることを確認する
