# TODOアプリ 設計書

この文書は、TODOアプリの設計・構成の「正」である。機能の振る舞いについては [spec.md](spec.md)、開発のルールと手順については [AGENTS.md](../AGENTS.md) と [docs/skills/](skills/) を参照。

## 1. 全体構成

- シングルページアプリケーション（SPA）。ビルド成果物は静的ファイルのみで、GitHub Pages（`/todo-app/`）から配信される。バックエンドは Supabase を採用し、ログイン時のみ通信する（[7. バックエンド設計](#7-バックエンド設計) 参照）
- 技術構成: React 19 + Vite 6 + TypeScript（strict）。UI ライブラリは Mantine v9 で、独自 CSS は持たない方針
- データはブラウザの localStorage を正とし、ログイン中はクラウド（Supabase）と同期する。未ログイン時は外部サービスとの通信を行わない

## 2. 主要モジュールと責務

アプリ本体は責務ごとにモジュール分割されている。

| ファイル | 主な要素 | 責務 |
| --- | --- | --- |
| `src/domain/types.ts` | `Task` / `Subtask` / `TaskList` / `TaskStorage` など | 保存データと画面で扱うデータの形の定義、表示用の定数（優先度・繰り返し・リストの既定値） |
| `src/domain/storage.ts` | `parseStorageJson` / `parseTasksJson` / `loadStorageData` / `saveTasks` / `serializeTasks` / `loadTheme` | 外部データの検証（型ガード）、localStorage との読み書き、スキーマの検証と移行、エクスポート形式への変換 |
| `src/domain/logic.ts` | `computeTaskStats` / `formatTaskStatsSummary` / `nextDueDate` / `matchesQuery` / `filterTasks` / `compareTasks` / `parseTags` | 統計集計と統計サマリーのテキスト化、繰り返しの次回期限計算、検索の一致判定、絞り込みと並び替え、期限判定、日付とタグ入力の正規化 |
| `src/domain/sync.ts` | `resolveInitialSync` / `isPristine` | 初回ログイン時の同期方針（アップロード／取り込み／競合確認）の判定 |
| `src/lib/supabase.ts` | `isSupabaseConfigured` / `loadSupabaseClient` | Supabase への接続基盤。環境変数による有効化、supabase-js の動的 import、アプリ向けの最小インターフェース（`SupabaseClientLike`）への変換 |
| `src/lib/sentry.ts` | `isSentryConfigured` / `buildSentryOptions` / `initSentry` | Sentry への接続基盤。環境変数（DSN）による有効化、@sentry/react の動的 import と初期化（[8. エラー監視](#8-エラー監視sentry) 参照） |
| `src/hooks/useTasks.ts` | `useTasks` | タスク・リスト・選択中リスト・Undo スナップショットの状態管理、localStorage への保存、タスクとリストへの操作（追加・完了・編集・並び替え・インポート/エクスポート等）。同期用の `adoptData`（取り込み）と `resetToGuest`（ログアウト時の初期化）も持つ |
| `src/hooks/useAuth.ts` | `useAuth` | 認証状態（ユーザー・読み込み中）の管理と、サインイン/アウトの委譲。未設定時は無効 |
| `src/hooks/useCloudSync.ts` | `useCloudSync` | ログイン時のクラウド同期。初回同期（アップロード／取り込み／競合の保持）と、ログイン中のデバウンス保存を担う |
| `src/components/AuthButton.tsx` | `AuthButton` | ヘッダーのログイン/ログアウト部品。表示の出し分けだけを担う |
| `src/components/SyncConflictDialog.tsx` | `SyncConflictDialog` | 同期の競合（自動判定できない場合）に、どちらを残すかを確認するダイアログ |
| `supabase/migrations/` | SQL マイグレーション | Supabase 側のテーブル定義と RLS ポリシー（フェーズ1は `user_data` テーブル） |
| `src/hooks/useViewSettings.ts` | `useViewSettings` | 表示設定（絞り込み・今日のみ・検索クエリ・タグ絞り込み・並び替え・検索欄の開閉・統計表示）の状態管理。Toolbar と表示計算の両方から使うためフックに束ねる |
| `src/components/TaskForm.tsx` | `TaskForm` | タスク追加フォーム。入力値と詳細項目の折り畳みを内部状態として持ち、追加はコールバック（`onAddTask`）で親へ渡す |
| `src/components/ListManager.tsx` | `ListManager` | リスト切り替えボタン群とリスト管理（追加・名前変更・削除）。管理パネルの開閉・入力値を内部状態として持ち、名前変更中かどうかを親へ通知する |
| `src/components/Toolbar.tsx` | `Toolbar` | 残り件数、絞り込み・検索・並び替え・タグ絞り込み、統計表示切替、エクスポート/インポート。表示設定は `useViewSettings` から受け取り、インポート用ファイル入力の ref は内部で管理する |
| `src/components/StatsPanel.tsx` | `StatsPanel` | 統計パネル（タスク統計サマリーのコピーを含む）と期限リマインダーのバッジ群 |
| `src/components/TaskList.tsx` | `TaskList` | タスク一覧の各行。編集フォーム・サブタスク欄・ドラッグ中 ID を内部状態として持ち、編集中かどうかを親へ通知する |
| `src/App.tsx` | `App` コンポーネント | 組み立て専用。全体にまたがる状態（テーマ、ショートカット一覧の開閉）とキーボードショートカットの抑止フラグだけを持ち、`useTasks`・`useViewSettings` と各コンポーネントを組み合わせる |

- `src/main.tsx`: エントリポイント。Mantine のスタイルを読み込み、`App` を `React.StrictMode` で描画する
- テスト: `src/App.test.tsx`（画面を通した統合テスト。コンポーネントもこの統合テストで検証する）と、対象モジュールの隣に同居させた単体テスト（`src/domain/*.test.ts`、`src/hooks/*.test.ts`）
- `e2e/`: E2E テスト（Playwright）

モジュールを追加・分割する場合は、この責務の境界に沿って分けること（配置ルールは [AGENTS.md](../AGENTS.md) の「ファイル配置」参照）。

## 3. 状態管理と永続化

- 状態管理は React の `useState` のみで行う（外部の状態管理ライブラリは使わない）。タスク・リストが正のデータで、表示用の一覧（絞り込み・並び替え後）はレンダリング時に導出する
- 正のデータの状態と保存処理は `src/hooks/useTasks.ts` に集約する。画面（App）はフックが返す状態と操作関数だけを使う
- 画面側の状態は「使う場所の近くに置く」を原則とし、次のように配置する
  - 表示設定（絞り込み・並び替え・検索・統計表示の切替）は `src/hooks/useViewSettings.ts` に束ねる。Toolbar とタスク一覧の表示計算の両方から使うため
  - フォームの入力値・編集状態・リスト管理の入力・ドラッグ中 ID など、その部品の中で完結する状態はコンポーネント内部で持つ
  - App に残すのは、全体にまたがる状態（テーマ、ショートカット一覧の開閉）と、キーボードショートカットの抑止に使うフラグ（編集中・名前変更中。子コンポーネントからコールバックで通知を受ける）だけとする
- 初期状態は `loadStorageData` で localStorage から読み込む。タスク・リストが変わるたびに `useEffect` で保存する（初回レンダリングでは保存しない。読み込んだデータをそのまま書き戻して旧形式を潰さないため）
- テーマと選択中リストは、それぞれ専用の localStorage キー（`todo-app-theme` / `todo-app-active-list`）に保存する
- 削除の取り消し（Undo）はスナップショット方式。削除前のタスク配列を state に保持し、5秒のタイマーで破棄する。削除以外の変更ではスナップショットを破棄する
- 保存処理は失敗しても例外を外へ出さない（容量超過などでもアプリを止めない）

### スキーマ移行の方式

- 保存データにはバージョン番号を持たせ、現行は v5（`SCHEMA_VERSION = 5`）。v5 ではデータ全体の最終更新日時（`updatedAt`）を保存形式に含める（クラウド同期の競合解決のため。design.md §7.5 参照）
- 読み込みとインポートは単一のパース関数 `parseStorageJson` に集約する。バージョンごとに分岐し、旧形式はメモリ上で現行形式に正規化する。次に保存が起きるタイミングで、現行形式として書き出される
- 未知の（将来の）バージョンは、意味が保証できないため読み込まない
- 形式を変えるときの作法（バージョン引き上げ・移行テスト・入出力の整合）は [AGENTS.md](../AGENTS.md) の「スキーマ変更の作法」に従う

## 4. テスト構成

- 単体テスト: Vitest + React Testing Library（jsdom 環境）。画面を通した統合テストは `src/App.test.tsx`、純粋関数とフックの単体テストは対象モジュールの隣（`src/domain/*.test.ts`、`src/hooks/*.test.ts`）に置く
  - 書き方の規約は [AGENTS.md](../AGENTS.md) の「テスト要件」と TDD の進め方に従う
- カバレッジ: v8 プロバイダで計測し、全項目（statements / branches / functions / lines）90% の閾値をゲートとする。対象は `src/` 配下で、エントリポイント・テスト補助・型定義ファイルは除外する
- E2E テスト: Playwright（Chromium）。ビルド＋プレビューサーバーに対して実行し、CI で回す

## 5. CI/CD とリリース

| ワークフロー | トリガー | 内容 |
| --- | --- | --- |
| CI（`ci.yml`） | PR | npm audit（high 以上で失敗）、型チェック、Lint、カバレッジ付き単体テスト、ビルド、E2E。カバレッジレポートをアーティファクトに保存 |
| CodeQL（`codeql.yml`） | PR 等 | 静的解析 |
| PR プレビュー（`preview.yml`） | PR | プレビューを gh-pages の `pr-preview` 配下へデプロイし、URL を PR にコメントする。PR クローズ時に削除 |
| Deploy（`deploy.yml`） | main への push | ビルドし、gh-pages ブランチへ配信する（`pr-preview` は保持） |
| Release Please（`release-please.yml`） | main への push | リリース PR の作成・更新 |
| Metrics（`metrics.yml`） | main への push | テスト数とカバレッジを計測し、metrics ブランチの履歴へ追記する（下記「テスト・カバレッジ履歴」参照） |
| Uptime（`uptime.yml`） | 30分間隔（schedule）・手動 | 公開サイト3つの死活監視。ダウン検知で Issue を自動作成し、復旧で自動クローズする（下記「死活監視」参照） |

- CI の Node バージョンは `.node-version` で固定し、各ワークフローは `node-version-file` でそれを参照する（正は `.node-version` の 22）
- 依存パッケージの更新は Dependabot が自動で PR を作る

### TypeScript のサイドバイサイド構成

TypeScript 7.0 にはコンパイラ API が無く（API は 7.1 で新設予定）、typescript-eslint が TS 7 系に未対応のため、通常の `typescript@^7` への更新では Lint が動かなくなる。そこで Microsoft 公式の回避策であるサイドバイサイド構成を採る。

- パッケージ名 `typescript` には互換パッケージ `@typescript/typescript6` を npm alias で入れる（`"typescript": "npm:@typescript/typescript6@^6.0.0"`）。typescript-eslint などコンパイラ API を使うツールは TS 6 の API を受け取る
- TypeScript 7 本体は `"@typescript/native": "npm:typescript@^7.0.2"` の alias で入れ、そちらが `tsc` バイナリを提供する（互換パッケージのバイナリは `tsc6` で競合しない）。`npm run typecheck` は TS 7 で動く
- Lint の構成（ESLint + typescript-eslint）は一切変えていない。暫定策は package.json の2行に閉じており、typescript-eslint が TS 7.1 以降の API に対応した時点で、alias を外して通常の `typescript@^7` に戻す（判定条件は typescript-eslint/typescript-eslint#10940 のクローズ＝対応リリースの公開）
- エディタ（VS Code）の TypeScript は TS 6 の言語サービスのままにする。これは意図した役割分担で、`.vscode/settings.json` の `typescript.tsdk` は `node_modules/@typescript/old/lib` を指している。互換パッケージ `@typescript/typescript6` は薄いラッパーで、`node_modules/typescript/lib` には API の再エクスポート（shim）はあるものの、VS Code が tsdk として必要とする `tsserver.js` が無い。言語サービスの実体は互換パッケージの依存である `@typescript/old`（実体は typescript@^6）配下にインストールされるため、tsdk はそちらを指定する。TS 7.0 にはエディタ向けの言語サービス（tsdk として使える `lib/typescript.js`）が無く、`@typescript/native` 側を tsdk に指定するとエディタの TS サポート自体が動かなくなるため、tsdk は切り替えない。型エラーの正は `npm run typecheck`（TS 7）とし、CI でも同じコマンドで検証する。TS 7 の言語サーバーは公式の Native Preview 拡張が別途提供しているが、必須ではないため導入していない
- Dependabot の扱い: ロックファイルには実パッケージ名（`typescript` の実体は `@typescript/typescript6`、`@typescript/native` の実体は `typescript` 7.0.2）で記録されるため対象として認識できる形式にはなっているが、実際に更新 PR が作られるかは次回の週次実行での確認待ち。作られない場合は手動でバージョンを追う

### テスト・カバレッジ履歴（metrics）

開発ダッシュボード（kitta81/todo-dev-dashboard）がテスト数とカバレッジの時系列グラフを描けるよう、計測結果を履歴として蓄積する仕組み。

- 保存先は専用ブランチ `metrics` の `metrics/history.json`（エントリの配列）。main のツリーにはシード用の初期ファイルだけを置き、以後の追記は metrics ブランチ側で行う
- エントリの形式は `{ date（ISO）, sha, tests（件数）, coverage: { statements, branches, functions, lines } | null, source }`。`source` は自動記録が `"ci"`、リリース時点の既知の値を手で入れたシードが `"release"`。カバレッジが不明な過去分は `coverage: null`
- Metrics ワークフローが main への push のたびに `scripts/metrics/record.mjs` を実行し、カバレッジ付きテストの結果からエントリを生成して追記する。追記ロジック（既存履歴の読み込み・重複 sha のスキップ・追記）は `scripts/metrics/history.mjs` の純粋関数に切り出し、単体テストで検証する
- バッジ表示用に `metrics/badge.json`（shields エンドポイント形式 `{ schemaVersion: 1, label: 'coverage', message: '<lines>%', color }`）も同じ場所に置く。`record.mjs` が history.json の書き込み時に一緒に生成し、README のバッジがこのファイルを指す。色は lines 90%以上で brightgreen、80%以上で yellow、それ以下で red、カバレッジ不明時は unknown / lightgrey
- metrics ブランチへの push は `GITHUB_TOKEN`（ワークフローに `contents: write` を明示）で行う。main のブランチ保護には触れない。トリガーは main への push のみに限定し、metrics ブランチへの push では発火しないため再帰しない
- テストが失敗したコミットは履歴に残さず、ワークフローを失敗として終了する（main の異常に気づけるようにするため）

### 死活監視（uptime）

公開サイトが落ちたことに気づけるよう、GitHub Actions の定期実行で死活監視する。当初は UptimeRobot を想定していたが、サインアップ時の人間確認（Cloudflare Turnstile）が自動化環境・ユーザー引き継ぎのいずれでも通らなかったため、GitHub Actions 方式に切り替えた（経緯は Issue #64 のコメントに記録）。

- 監視対象は公開サイト3つ: TODOアプリ本体（https://kitta81.github.io/todo-app/）、muse-showcase、todo-dev-dashboard
- Uptime ワークフローが30分間隔（`*/30 * * * *`）と手動実行（workflow_dispatch）で `scripts/uptime/run.mjs` を実行し、各サイトを curl で確認する。HTTP 200 のみを正常とし、200 以外または15秒のタイムアウトをダウンと判定する
- ダウン時: そのサイト用の open な Issue（ラベル `uptime`、タイトルにサイトの URL を含む形式で照合）が無ければ新規作成する。既にあれば何もしない（重複を作らない）
- 復旧時: そのサイト用の open な Issue があれば、復旧コメントを付けてクローズする
- 判定と Issue の要否決定は `scripts/uptime/check.mjs` の純粋関数に切り出し、単体テストで検証する。Issue の読み書きは `GITHUB_TOKEN`（ワークフローに `issues: write` を明示）で行う
- 制約: GitHub の schedule は混雑時に数分遅れたり、まれにスキップされることがある。通知は Issue 経由のメールになる

### リリース

- バージョンと CHANGELOG は release-please がコミットの種別プレフィックスから生成する。手動でバージョンを上げたりタグを打ったりしない
- release-please は既定の `GITHUB_TOKEN` で動作する（専用 GitHub App の秘密鍵やシークレット登録は不要）。前提として、リポジトリ設定「Allow GitHub Actions to create and approve pull requests」が有効である必要がある。なお、`GITHUB_TOKEN` で作られたリリース PR では CI が自動起動しないため、リリース自動マージ側で CI を起動する（詳細は [docs/skills/release.md](skills/release.md) を参照）
- リリース PR のマージはユーザーの承認後に行う。マージされると GitHub Release とタグが作られ、Deploy によって本番へ反映される

## 6. AI レビュー（Gemini Code Assist）の位置づけ

- PR には Gemini Code Assist による自動レビューが付く。レビューの観点は `.gemini/styleguide.md` に定義し、仕様・設計との不整合も指摘対象に含める
- AI レビューの指摘は鵜呑みにせず、証拠（CI 結果・ローカル実行・公式情報）で正しさを判断してから対応する。対応手順は [docs/skills/review-response.md](skills/review-response.md) 参照
- 開発ハーネス（AGENTS.md と docs/skills/ の手順書群）が、人間とエージェント共通の作業ルールである。各タスクの完了時には振り返りを行い、学びをハーネスへ還元する（[docs/skills/retrospective.md](skills/retrospective.md)）
- AGENTS.md はテンプレート利用に備え、各節を汎用／固有に分類している（AGENTS.md の「テンプレートとしての構成」）。新しいアプリでは固有部分だけを差し替える
- 他の AI ツール向けの入口として `CLAUDE.md` と `.cursor/rules/agents.mdc` を置くが、内容は AGENTS.md と docs/skills/ への案内のみとし、ルールの二重管理を避ける
- Issue と PR の型は `.github/ISSUE_TEMPLATE/` と `.github/pull_request_template.md` に置く。Issue には受け入れ条件の欄を必須として含め、PR には変更概要・テスト結果・振り返りの欄を用意して、記録の形式を揃える

## 7. バックエンド設計

この節は、Issue #63 で導入したバックエンド（Supabase）の設計を記録するもの。方針は 2026-12-03 にユーザー承認され、同日に実装済み（#120・#121・#122）。実プロジェクトへの接続は、プロジェクト作成後に接続情報（リポジトリ変数）を設定して行う（§7.8）。

### 7.1 全体構成

- バックエンドは Supabase（PostgreSQL + Auth）を採用する。フロントエンドは GitHub Pages の静的配信のまま変えない
- ログインは任意機能とする。未ログイン時は現行どおり localStorage のみで完結し、オフラインでも使える

```
ブラウザ（React SPA / GitHub Pages）
  ├─ 未ログイン時: localStorage のみで動作（現行どおり）
  └─ ログイン時: supabase-js ── HTTPS ──▶ Supabase
                                            ├─ Auth（Google ログイン）
                                            └─ PostgreSQL（user_data テーブル + RLS）
```

- `supabase-js` は動的 import とし、ログイン操作をしたときにだけ読み込む。初期表示のバンドルには含めない

### 7.2 認証

- 認証方式は Google ログイン（Supabase Auth）。パスワードは自前で持たない
- 認証と DB（RLS）は同時導入を前提とする。データの持ち主を決めるのが認証であり、RLS の「自分のデータだけ」は認証が返すユーザー ID を前提にするため、後付けにすると設計のやり直しになる

### 7.3 データモデル（フェーズ1）

- フェーズ1ではテーブルを正規化しない。ユーザー1人につき1行に、データ一式を保存する

| 列 | 型 | 内容 |
| --- | --- | --- |
| `user_id` | uuid（主キー） | 認証ユーザー ID（`auth.users` を参照） |
| `schema_version` | integer | 保存データのスキーマバージョン（現行は 5） |
| `data` | jsonb | スキーマ形式のデータ一式（リスト・タスク・サブタスク） |
| `updated_at` | timestamptz | 最終更新日時。同期の競合解決に使う |

- アクセスは `user_id` で1行を引くだけなので、フェーズ1の間はクエリチューニングを要しない
- クラウドから読み込んだデータも、現行の検証・移行ロジック（`parseStorageJson` 等）を通してから使う。スキーマ移行の作法は従来どおり（[AGENTS.md](../AGENTS.md) の「スキーマ変更の作法」）
- **マイグレーション適用後の必須手順（Data API への公開）**: SQL Editor で作成したテーブルは、Supabase の Data API に自動では公開されない。Integrations → Data API の設定で対象テーブル（`user_data`）を公開（exposed）にしないと、アプリ（supabase-js / PostgREST）から読み書きできない。RLS ポリシーの設定だけでは不十分で、公開設定がないと同期が無言で失敗する。実接続時（2026-12-03）に実際にこの状態に陥り、公開設定を有効化して同期の正常動作を確認済み。以後、テーブルを追加・再作成したときは必ずこの公開設定まで行うこと

### 7.4 RLS とセキュリティの前提

- RLS（Row Level Security）で「`auth.uid() = user_id` の行だけ読み書き可」とし、自分のデータしか触れないことを DB 側で担保する。これが防御の正である
- フロントに置く公開キー（anon key）は公開される前提のものとして扱う。強い権限を持つ `service_role` キーはフロントに絶対に置かない（必要になった場合は Edge Functions 側に隔離する）
- フロント側のバリデーションや制御は改ざんされうる前提で、UX のためのものと位置づける。整合性の担保は DB 側（RLS・制約）に置く
- ログイントークンは `supabase-js` がブラウザ側に保持する前提で、XSS 対策（React のエスケープ、依存パッケージの監査、CodeQL）を継続する

### 7.5 同期ルール

- 表示はローカルキャッシュ（localStorage）から即時に行い、裏でクラウドから最新を取得して反映する（初回表示をネットワーク待ちにしない）
- 保存は、データが変わるたびにデバウンス（1秒）を入れてクラウドへ送る
- クラウドへの保存（デバウンス保存・競合解決時の保存）は Promise チェーンで直列化し、並行した書き込みが古いデータで新しいデータを上書きしないようにする。実行時により新しい変更が控えている保存はスキップする
- 初回同期のアップロードも同じキューに繋ぎ、アップロード中に起きた変更の保存が追い越されないようにする。ユーザーが切り替わった場合は、前のユーザーの未処理の保存が新しいユーザーの保存をブロックしないよう、初回同期の開始時にキューをリセットする
- キューに入った保存は実行時にユーザーが切り替わっていないか確認し、切り替わっていたら実行しない（別ユーザーのデータを誤って保存しないため）。すでに同じスタンプが同期済みなら、その保存はスキップする（二重保存を防ぐ）
- 競合の解決は、更新日時（`updated_at`）の新しい方を正とする last-write-wins。個人利用で端末をまたいだ同時編集はほぼ起きない前提の単純方式とする
- 初回ログイン時: クラウド側が空なら、ローカルのデータをそのままアップロードする。両方にデータがある場合は、更新日時の新しい方を正とする。判定は純粋関数 `resolveInitialSync`（`src/domain/sync.ts`）に集約する
- ローカル側の更新日時はスキーマ v5 から保存形式に含めて記録する（`updatedAt`）。v4 以前に作られたローカルデータには更新日時がなく比較できない。その場合はデータを黙って捨てず、どちらを残すかユーザーに確認する（`SyncConflictDialog`）。ローカルに実質的なデータ（タスク）がない場合は、確認せずクラウドを取り込む
- クラウドから取り込んだデータは `useTasks` の `adoptData` でローカルに置き換え、更新日時も引き継ぐ。配列はコピーして渡し、同じ参照でも保存 effect が走るようにする。取り込んだデータ（同期済みの更新日時と一致するもの）はクラウドへ送り返さない
- クラウドのデータを現行の検証・移行ロジックで解釈できない場合（将来のバージョン等）は、どちらのデータにも触らず同期を中止する
- ログアウト時: ローカルのキャッシュを消し、ゲスト状態（localStorage のみの新規状態）に戻る（`resetToGuest`）。端末を共有しても前ユーザーのデータが残らないようにするため
- 同期処理の本体は `src/hooks/useCloudSync.ts`。接続情報が未設定の環境ではクライアント自体が読み込まれず、同期は一切動作しない

### 7.6 プレビュー環境の扱い

- PR プレビュー（gh-pages ブランチへのプレビューデプロイ）は **Supabase に接続しない**。プレビュー環境には接続情報（プロジェクト URL・公開キー）を渡さず、ログイン・同期機能は無効化された状態でデプロイする。プレビューではゲストモード（localStorage のみ）で画面と操作の動作確認を行う
- 理由は、未レビューのコードが本番 DB に触らないようにするためである。プレビューも本番 Supabase につなぐ案は採らない
- 将来、同期機能までプレビューで確認したくなった場合は、本番とは別に検証用の Supabase プロジェクトを用意し、プレビューはそちらに接続する方式を検討する（現時点では採用しない）

### 7.7 フェーズ2の見通し（将来）

- データ量やサーバー側クエリの必要性が出てきたら、テーブルを正規化する（lists / tasks / subtasks）
- その時点で、アクセスパターンに合わせてインデックスを設計する。RLS で常に条件に入る `user_id` を先頭にした複合インデックス（例: `(user_id, list_id)`、`(user_id, 期限)`）、タグ検索には GIN、本文検索には pg_trgm 等を候補とする
- 運用後は Supabase の性能ダッシュボードで実行時間の長いクエリを実測し、遅いものだけを対象に EXPLAIN で確認して対応する。最初から全てにインデックスを張ることはしない（書き込みが遅くなるため）

### 7.8 未決事項・前提

- **Supabase アカウントの作成（オーナー作業）が実接続の前提**である。プロジェクト作成後、接続情報（プロジェクト URL と公開キー）をリポジトリ変数 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` に設定すると、本番デプロイでログイン機能が有効になる（deploy.yml 経由）。あわせて Supabase 側で Google ログインの有効化と、マイグレーション（`supabase/migrations/`）の適用が必要
- 実プロジェクトでのログイン・同期の動作確認は、接続情報の設定後に別途行う
- 本件の管理は Issue #63 で行う

## 8. エラー監視（Sentry）

この節は、Issue #50 で導入したエラー監視（Sentry）の設計を記録するもの。プロジェクトはオーナーが作成済み（組織 orbit0801、プロジェクト todo-app、React、無料プラン）。

### 8.1 有効化と接続

- 有効化は環境変数 `VITE_SENTRY_DSN` で切り替える。設定されている場合のみ、`src/lib/sentry.ts` の `initSentry` が `@sentry/react` を動的 import して初期化する。未設定の場合は SDK 自体を読み込まない（Supabase 連携と同じパターン）
- 初期化はエントリポイント（`src/main.tsx`）から起動直後に行う。初期化に失敗してもアプリの起動は妨げない（失敗時は監視なしで継続し、次回呼び出しで再試行できるようキャッシュを破棄する）
- DSN は GitHub の Actions シークレット `VITE_SENTRY_DSN` に登録し、本番デプロイ（deploy.yml）でのみビルドに渡す。PR プレビューには渡さないため、プレビューでは監視は無効になる（§7.6 と同じ考え方）。DSN は送信専用のキーで、バンドルに埋め込まれる前提の値である

### 8.2 捕捉範囲とリリース紐づけ

- 捕捉範囲はエラーのみとする。`tracesSampleRate` は 0 とし、パフォーマンス計測（トレース）は行わない。セッションリプレイも有効化しない
- `release` には package.json の `version` を渡し、エラーをリリースバージョンと紐づける（release-please がバージョンを管理するため、リリースごとに自動で切り替わる）
- 初期化オプションの組み立ては純粋関数 `buildSentryOptions` に切り出し、単体テストで検証する

## 9. テンプレートとしての利用

このリポジトリは、TODOアプリ本体であると同時に、同構成（React + Vite + TypeScript、開発ハーネス、CI/CD、監視・計測の仕組み）で新しいアプリを作るときの雛形でもある。

- 雛形から新しいアプリを起こす手順と差し替えチェックリストは [docs/template.md](template.md) にまとめる
- アプリ名・表示名に連動する機械的な置換は、初期化スクリプト（`scripts/init/run.mjs`）で行う。置換計画と適用のロジックは `scripts/init/init.mjs` の純粋関数に切り出し、単体テストで検証する。スクリプトが対象とするのは特定できる文字列だけに絞り、接続先の作り直しや文書の書き換え等はチェックリスト側で扱う
- 接続先（Supabase / Sentry 等）は雛形元のプロジェクトを共有せず、アプリごとに新規作成する前提とする
