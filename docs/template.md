# テンプレート利用ガイド

このリポジトリは、TODOアプリ本体であると同時に、React + Vite + TypeScript で新しいアプリを作るときの雛形（テンプレート）でもある。この文書は、雛形から新しいアプリを起こす手順と、差し替えが必要な箇所のチェックリストをまとめたもの。

設計上の位置づけは [design.md](design.md) の「テンプレートとしての利用」を参照。開発の進め方そのものは [AGENTS.md](../AGENTS.md) が正で、新しいアプリでもそのまま使う（アプリ固有の事情だけ差し替える。分離の考え方は AGENTS.md の「テンプレートとしての構成」を参照）。

## 手順

### 1. Template Repository から新しいリポジトリを作る

- このリポジトリを Template Repository として使うには、GitHub の Settings → General → 「Template repository」にチェックが入っている必要がある（未設定の場合はリポジトリのオーナーがブラウザで設定する）
- GitHub の「Use this template」→「Create a new repository」から、新しいアプリ名でリポジトリを作成する
- ブランチ保護、release-please 用 GitHub App のインストール、Gemini Code Assist の有効化など、リポジトリ設定はテンプレートに含まれないため、新リポジトリ側で再度設定する（このリポジトリの設定を正とする）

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

#### 環境変数と接続先（すべて作り直す）

接続先はテンプレート元のプロジェクトを共有せず、新しいアプリ用に新規作成する。環境変数の意味と未設定時の振る舞いは `.env.example` を参照。

- [ ] Supabase: 新しいプロジェクトを作成し、`supabase/migrations/` のマイグレーションを適用する。Data API へのテーブル公開も忘れない（design.md §7.3）。認証の URL 設定（Site URL / Redirect URLs）を新しい公開 URL に合わせる
- [ ] Google ログインを使う場合: Google Cloud 側で新しい OAuth クライアントを作り、Supabase のプロバイダ設定に入れる
- [ ] GitHub リポジトリに接続情報を設定する: リポジトリ変数 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`、シークレット `VITE_SENTRY_DSN`
- [ ] Sentry: 新しいプロジェクト（React）を作成し、DSN を上記シークレットに登録する

#### 監視と計測

- [ ] 死活監視: `scripts/uptime/check.mjs` の `SITES` を新しいアプリの公開 URL 等に差し替える
- [ ] メトリクス履歴: `metrics/history.json`（main 側のシード）を空配列にする。metrics ブランチは初回実行時に作られるため、旧アプリの metrics ブランチを持ち込まない

#### 文書

- [ ] `docs/spec.md` を新しいアプリの仕様に書き換える
- [ ] `docs/design.md` のアプリ固有の記述を書き換える（土台の仕組みの記述は流用できる）
- [ ] `AGENTS.md` のアプリ固有の事情（「テンプレートとしての構成」で固有とされた節）を書き換える

### 4. 動作確認

- [ ] `npm ci` → `npm run typecheck` / `npm run lint` / `npm run test:coverage` が成功する
- [ ] `npm run build` が成功し、プレビューで表示とタイトルを確認する
- [ ] GitHub Pages を有効化し、初回デプロイが成功する
- [ ] 最初の変更を Issue → PR の流れで入れてみて、CI・プレビュー・レビューの一連が回ることを確認する
