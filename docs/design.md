# TODOアプリ 設計書

この文書は、TODOアプリの設計・構成の「正」である。機能の振る舞いについては [spec.md](spec.md)、開発のルールと手順については [AGENTS.md](../AGENTS.md) と [docs/skills/](skills/) を参照。

## 1. 全体構成

- シングルページアプリケーション（SPA）。バックエンドはなく、ビルド成果物は静的ファイルのみで、GitHub Pages（`/todo-app/`）から配信される
- 技術構成: React 19 + Vite 6 + TypeScript（strict）。UI ライブラリは Mantine v9 で、独自 CSS は持たない方針
- データはブラウザの localStorage に保存する。外部サービスとの通信は行わない

## 2. 主要モジュールと責務

アプリ本体は責務ごとにモジュール分割されている。

| ファイル | 主な要素 | 責務 |
| --- | --- | --- |
| `src/domain/types.ts` | `Task` / `Subtask` / `TaskList` / `TaskStorage` など | 保存データと画面で扱うデータの形の定義、表示用の定数（優先度・繰り返し・リストの既定値） |
| `src/domain/storage.ts` | `parseStorageJson` / `parseTasksJson` / `loadStorageData` / `saveTasks` / `serializeTasks` / `loadTheme` | 外部データの検証（型ガード）、localStorage との読み書き、スキーマの検証と移行、エクスポート形式への変換 |
| `src/domain/logic.ts` | `computeTaskStats` / `nextDueDate` / `matchesQuery` / `filterTasks` / `compareTasks` / `parseTags` | 統計集計、繰り返しの次回期限計算、検索の一致判定、絞り込みと並び替え、期限判定、日付とタグ入力の正規化 |
| `src/hooks/useTasks.ts` | `useTasks` | タスク・リスト・選択中リスト・Undo スナップショットの状態管理、localStorage への保存、タスクとリストへの操作（追加・完了・編集・並び替え・インポート/エクスポート等） |
| `src/hooks/useViewSettings.ts` | `useViewSettings` | 表示設定（絞り込み・今日のみ・検索クエリ・タグ絞り込み・並び替え・検索欄の開閉・統計表示）の状態管理。Toolbar と表示計算の両方から使うためフックに束ねる |
| `src/components/TaskForm.tsx` | `TaskForm` | タスク追加フォーム。入力値と詳細項目の折り畳みを内部状態として持ち、追加はコールバック（`onAddTask`）で親へ渡す |
| `src/components/ListManager.tsx` | `ListManager` | リスト切り替えボタン群とリスト管理（追加・名前変更・削除）。管理パネルの開閉・入力値を内部状態として持ち、名前変更中かどうかを親へ通知する |
| `src/components/Toolbar.tsx` | `Toolbar` | 残り件数、絞り込み・検索・並び替え・タグ絞り込み、統計表示切替、エクスポート/インポート。表示設定は `useViewSettings` から受け取り、インポート用ファイル入力の ref は内部で管理する |
| `src/components/StatsPanel.tsx` | `StatsPanel` | 統計パネルと期限リマインダーのバッジ群 |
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

- 保存データにはバージョン番号を持たせ、現行は v4（`SCHEMA_VERSION = 4`）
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

- CI の Node バージョンは 22
- 依存パッケージの更新は Dependabot が自動で PR を作る

### リリース

- バージョンと CHANGELOG は release-please がコミットの種別プレフィックスから生成する。手動でバージョンを上げたりタグを打ったりしない
- release-please は専用の GitHub App（kitta81-release-please）のトークンで動作する。これにより、リリース PR にも通常の PR と同様に CI が自動で起動する
- リリース PR のマージはユーザーの承認後に行う。マージされると GitHub Release とタグが作られ、Deploy によって本番へ反映される

## 6. AI レビュー（Gemini Code Assist）の位置づけ

- PR には Gemini Code Assist による自動レビューが付く。レビューの観点は `.gemini/styleguide.md` に定義し、仕様・設計との不整合も指摘対象に含める
- AI レビューの指摘は鵜呑みにせず、証拠（CI 結果・ローカル実行・公式情報）で正しさを判断してから対応する。対応手順は [docs/skills/review-response.md](skills/review-response.md) 参照
- 開発ハーネス（AGENTS.md と docs/skills/ の手順書群）が、人間とエージェント共通の作業ルールである。各タスクの完了時には振り返りを行い、学びをハーネスへ還元する（[docs/skills/retrospective.md](skills/retrospective.md)）
