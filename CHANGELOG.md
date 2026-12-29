# Changelog

## [0.16.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.15.0...todo-app-v0.16.0) (2026-12-29)


### 新機能

* 統計に期限設定済み割合とタグの種類数を表示 ([#203](https://github.com/kitta81/todo-app/issues/203)) ([01bb678](https://github.com/kitta81/todo-app/commit/01bb6789722e6419b4c81c792f2c2af0d705bf3c))

## [0.15.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.14.0...todo-app-v0.15.0) (2026-12-28)


### 新機能

* 期限切れ未完了タスクの割合を表示する ([#199](https://github.com/kitta81/todo-app/issues/199)) ([87b3512](https://github.com/kitta81/todo-app/commit/87b35126b4ee8c0c05ff4d3c8a9fc26fd4bbee0c))

## [0.14.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.13.0...todo-app-v0.14.0) (2026-12-27)


### 新機能

* 期限なし未完了タスク件数を統計に表示する ([#193](https://github.com/kitta81/todo-app/issues/193)) ([cd70d9e](https://github.com/kitta81/todo-app/commit/cd70d9ee1cb40db25a0ef61374d1da11bc590f53))
* 来週が期限の未完了タスク件数を統計に表示する ([#195](https://github.com/kitta81/todo-app/issues/195)) ([59573b8](https://github.com/kitta81/todo-app/commit/59573b8b0849f14461cbb554eecaebec086f7f7d))

## [0.13.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.12.0...todo-app-v0.13.0) (2026-12-26)


### 新機能

* タスク統計サマリーをコピーできるようにする ([#189](https://github.com/kitta81/todo-app/issues/189)) ([6438038](https://github.com/kitta81/todo-app/commit/6438038b7ec1cade4529042a2b3b59884db14924))

## [0.12.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.11.0...todo-app-v0.12.0) (2026-12-24)


### 新機能

* 今週が期限の未完了タスク件数を表示する ([#186](https://github.com/kitta81/todo-app/issues/186)) ([cdad6ad](https://github.com/kitta81/todo-app/commit/cdad6ad06f40a0421a475820d1b27dfd14bd2888))

## [0.11.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.10.1...todo-app-v0.11.0) (2026-12-13)


### 新機能

* initスクリプトで playwright.config.ts の baseURL を置換する ([#158](https://github.com/kitta81/todo-app/issues/158)) ([06c9f5e](https://github.com/kitta81/todo-app/commit/06c9f5ecd37312fcd176c881fe06eba1ec740564))
* initスクリプトで uptime の SITES を新しいアプリの公開サイトに置換する ([#161](https://github.com/kitta81/todo-app/issues/161)) ([9002c69](https://github.com/kitta81/todo-app/commit/9002c69d0e38ae2d16698947c8731f7fd94dba6d))
* READMEにテストカバレッジのバッジを表示する ([#163](https://github.com/kitta81/todo-app/issues/163)) ([49064fa](https://github.com/kitta81/todo-app/commit/49064fa7318b8a4dee5f92e939e1ccf12539e005))


### 修正

* 同期の保存を Promise チェーンで直列化し、adoptData で配列をコピーする ([#165](https://github.com/kitta81/todo-app/issues/165)) ([32cb336](https://github.com/kitta81/todo-app/commit/32cb336f0d3e33c832418497bdafba9bf5aa3770))

## [0.10.1](https://github.com/kitta81/todo-app/compare/todo-app-v0.10.0...todo-app-v0.10.1) (2026-12-06)


### 修正

* tsdk の指定先を @typescript/old/lib に変更し、design.md の記述を実態に合わせる ([d2eb1b0](https://github.com/kitta81/todo-app/commit/d2eb1b0e71d356403579e36739593b6df64fa59c))
* tsdk の指定先を @typescript/old/lib に変更する ([6b4870f](https://github.com/kitta81/todo-app/commit/6b4870f9d55b7b989bbb2512a30c683c11a08a64))

## [0.10.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.9.0...todo-app-v0.10.0) (2026-12-06)


### 新機能

* テンプレート初期化スクリプトと利用ガイドを追加 ([953164d](https://github.com/kitta81/todo-app/commit/953164d3ee60b2f5c0311a406cf3b3b67dbf3027))
* テンプレート化の仕組みを整える（利用ガイドと初期化スクリプト） ([f61e5de](https://github.com/kitta81/todo-app/commit/f61e5de8d37fe1ca538b4163b5ab5f90d6b0c298))


### 修正

* レビュー指摘への対応（CLAUDE.md のコマンド一覧を AGENTS.md と同じ表記に分割） ([c41dd72](https://github.com/kitta81/todo-app/commit/c41dd72f82063a43da970344a493f6625d077f29))
* レビュー指摘への対応（Markdown の行末空白設定、EditorConfig 拡張の追加） ([e3e7541](https://github.com/kitta81/todo-app/commit/e3e75415556fa6ddfd1e99aad7c49d44b72bd1c7))
* レビュー指摘への対応（package-lock.json の name 同期、書き込み前の全件検証） ([f4aa592](https://github.com/kitta81/todo-app/commit/f4aa592a99366668d8a8505a1360b9bea32f5c3e))

## [0.9.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.8.0...todo-app-v0.9.0) (2026-12-05)


### 新機能

* 死活監視ワークフロー（uptime）を追加する ([8efdb91](https://github.com/kitta81/todo-app/commit/8efdb9165270d5c92e62ae59e542b431a6a69af3))
* 死活監視を導入する（GitHub Actions方式） ([e7d5bb2](https://github.com/kitta81/todo-app/commit/e7d5bb202620109dfbc75e96de9e7de2f16e1048))


### 修正

* レビュー指摘への対応（run.mjs のエラーハンドリング） ([56c060e](https://github.com/kitta81/todo-app/commit/56c060e6443f2991699c14e9eba8e81b5a900f56))

## [0.8.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.7.0...todo-app-v0.8.0) (2026-12-05)


### 新機能

* Sentry でエラー監視を入れる ([f01673a](https://github.com/kitta81/todo-app/commit/f01673ae51c10d390b056effda34114ece09d01d))
* Sentryでエラー監視を導入する ([c95b700](https://github.com/kitta81/todo-app/commit/c95b7003e8361065bfa80a40bb772f130042fed8))

## [0.7.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.6.0...todo-app-v0.7.0) (2026-12-03)


### 新機能

* テスト数とカバレッジの履歴を metrics ブランチに自動蓄積する ([c047136](https://github.com/kitta81/todo-app/commit/c047136996d93033bd243e85bee44d5694f96b97))
* テスト数とカバレッジの履歴を metrics ブランチへ自動記録する仕組みを追加（[#128](https://github.com/kitta81/todo-app/issues/128)） ([c002efe](https://github.com/kitta81/todo-app/commit/c002efea2c61cbe3131de138a018f762fd4d071e))


### 修正

* レビュー指摘対応（カバレッジ集計の欠損を null 扱いに、一時ディレクトリの掃除、引数解析の堅牢化）（[#128](https://github.com/kitta81/todo-app/issues/128)） ([4e15f50](https://github.com/kitta81/todo-app/commit/4e15f50be50bed5e6b242aa419abdeb0d8cbaf7e))

## [0.6.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.5.0...todo-app-v0.6.0) (2026-12-03)


### 新機能

* Supabase クライアント基盤と Google ログイン UI の追加 ([f40d1da](https://github.com/kitta81/todo-app/commit/f40d1dacd0a6d842f5e4cf4345a636476ab7bbc1))
* Supabase クライアント基盤と Google ログイン UI を追加 ([152ecdd](https://github.com/kitta81/todo-app/commit/152ecdd830e7a3c3272551e2c546fc9e5f4682a5))
* スキーマv5（更新日時の記録）と Supabase マイグレーションの追加 ([b19a51b](https://github.com/kitta81/todo-app/commit/b19a51b4492792b25067e76df41386373863a67f))
* スキーマv5で更新日時を記録し、Supabase マイグレーションを追加 ([7154883](https://github.com/kitta81/todo-app/commit/7154883e5d9ba73846f47d81beb656faf9f4d18e))
* スキーマv5の型定義に updatedAt を追加 ([ca19d22](https://github.com/kitta81/todo-app/commit/ca19d2200b95519c35f0188690cfa032decea362))
* ログイン時のクラウド同期（初回アップロード・last-write-wins・競合確認） ([23feab2](https://github.com/kitta81/todo-app/commit/23feab2bd3daf2744d5d899931b985fc52435bc5))
* ログイン時のクラウド同期を実装 ([c31c7c5](https://github.com/kitta81/todo-app/commit/c31c7c5a49c47a40b23311c44826da165eb93ab4))


### 修正

* Supabase クライアント読み込み失敗時の再試行と認証処理の例外ハンドリング ([1af2151](https://github.com/kitta81/todo-app/commit/1af215184b4cda6ee3a6b8d0b7de42f6097c1d01))
* インポート時に元の updatedAt を保持する ([fa30d73](https://github.com/kitta81/todo-app/commit/fa30d73dcad0feecd435a1799d12c3c3da1389e9))
* 競合解決のアップロード失敗時に同期済み扱いにしない ([b837988](https://github.com/kitta81/todo-app/commit/b837988ba1f5e92e77cc318da8702e280d308a2f))

## [0.5.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.4.0...todo-app-v0.5.0) (2026-12-03)


### 新機能

* 検索を大文字小文字を区別しない部分一致にし、タグとサブタスクも対象にする ([0ee2a9a](https://github.com/kitta81/todo-app/commit/0ee2a9ab49f2de5545f639af3ddbc7bcc83428b3))
* 検索を大文字小文字を区別しない部分一致にし、タグとサブタスクも対象にする ([b9b2c37](https://github.com/kitta81/todo-app/commit/b9b2c370bbe9def81dfcd6cb86aaa56361e7e72c))


### 修正

* インポートの Undo でリストも復元する ([b5eb201](https://github.com/kitta81/todo-app/commit/b5eb20198cd2e059551b4e9543864e7aed784679))
* インポートの Undo でリストも復元するようスナップショットをタスクとリストの組に変更し、spec を更新 ([c91b19a](https://github.com/kitta81/todo-app/commit/c91b19a15c8fb2c5d0109bd2aa296ae63ff5072f))
* レビュー指摘対応として Undo バーの文言を操作種別で出し分ける ([9fe6252](https://github.com/kitta81/todo-app/commit/9fe6252f1dafba2f606030ad5636b7581e75d995))

## [0.4.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.3.0...todo-app-v0.4.0) (2026-12-02)


### 新機能

* ファーストビューのコントロールを整理して画面をスッキリさせる ([3297583](https://github.com/kitta81/todo-app/commit/32975831e53d12ee572e31107d9e5bdd78d62df5))
* ファーストビューのコントロールを整理して画面をスッキリさせる ([9921d19](https://github.com/kitta81/todo-app/commit/9921d19ff17a11423ee419e8444739e197b716f7))


### 修正

* 並び順ボタンのaria-labelに現在の並び順を含める ([d8ceb24](https://github.com/kitta81/todo-app/commit/d8ceb24fb3a2dbdf2300185c2d4108c889603e10))

## [0.3.0](https://github.com/kitta81/todo-app/compare/todo-app-v0.2.1...todo-app-v0.3.0) (2026-12-02)


### 新機能

* キーボードショートカット対応 ([38e24d5](https://github.com/kitta81/todo-app/commit/38e24d57fc1da61b2889fd7acd9a098db93d46cb))
* キーボードショートカット対応 ([20f5149](https://github.com/kitta81/todo-app/commit/20f5149c62d7e1b3694ff869f010e1f6070d580b))
* サブタスク対応（スキーマv3） ([3085369](https://github.com/kitta81/todo-app/commit/3085369ec861434f117637cf78e0298f8e3ec5a9))
* サブタスク対応（スキーマv3） ([90e860d](https://github.com/kitta81/todo-app/commit/90e860d0a87b6114425a27b41b5a8bdae14c8edf))
* タスクのピン留め ([95b19b4](https://github.com/kitta81/todo-app/commit/95b19b469d6fa7f566db72e9e399faadd3e04636))
* タスクのピン留め ([fbb3d16](https://github.com/kitta81/todo-app/commit/fbb3d160a12686b1fa7c636cd358827886d2b33f))
* 今日のタスクへの絞り込み表示 ([a7344e4](https://github.com/kitta81/todo-app/commit/a7344e4d50d971327e66b8346795f8b20dcd9209))
* 今日のタスクへの絞り込み表示 ([4542e52](https://github.com/kitta81/todo-app/commit/4542e52de13a74738934d92e968cc487ede51777))
* 統計表示を追加 ([9a911f6](https://github.com/kitta81/todo-app/commit/9a911f6b2050142dbc38db0ffb23bcd9d2936ca8))
* 統計表示を追加 ([dc97a9f](https://github.com/kitta81/todo-app/commit/dc97a9f168020cd7d90c9121d82a44d690e7e30f))
* 複数リスト対応（スキーマv4） ([80b56ae](https://github.com/kitta81/todo-app/commit/80b56ae3ab2f5515851d29d841dd57eb0bb27f55))
* 複数リスト対応（スキーマv4） ([41bb529](https://github.com/kitta81/todo-app/commit/41bb52903ee8acc32813e50f9df089a8fd184b58))


### 修正

* レビュー指摘対応（e.targetの型ガードとテストのuserEvent統一） ([7092bed](https://github.com/kitta81/todo-app/commit/7092beda3bfa8fee3e3c4fb162935935df477e9c))
* レビュー指摘対応（ピン留め境界を越える並び替えを制限） ([ac8cc71](https://github.com/kitta81/todo-app/commit/ac8cc717d3b83e19552b64ae6ef16f853c03d130))
* レビュー指摘対応（今日のタスクボタンにaria-labelを追加） ([5dcb9d5](https://github.com/kitta81/todo-app/commit/5dcb9d534c70bac9e23f364a65751444ba336dd5))
* レビュー指摘対応（保存データ読み込みを1回化、デフォルトリストを常に補完） ([ea75ff9](https://github.com/kitta81/todo-app/commit/ea75ff9149026d5c00ca6c4de58936daeb34af1a))
* レビュー指摘対応（次回分のサブタスクIDを振り直す） ([aa3df9c](https://github.com/kitta81/todo-app/commit/aa3df9cf5b6e599124609b661cec89d79a5855be))
* レビュー指摘対応（統計集計を単一ループ化し、パネル表示中のみ計算） ([389f1f5](https://github.com/kitta81/todo-app/commit/389f1f5ec28d4123ba4a8a0764c5ffacf981e235))

## [0.2.1](https://github.com/kitta81/todo-app/compare/todo-app-v0.2.0...todo-app-v0.2.1) (2026-12-02)


### 修正

* スマホで見やすいレイアウトにする ([8431ed8](https://github.com/kitta81/todo-app/commit/8431ed85940c00561e15ec0955c22a017b649ef2))
* スマホで見やすいレイアウトにする ([3ef0005](https://github.com/kitta81/todo-app/commit/3ef0005a39f6abd931a6885ea9c1e1ac73288767))
* メタ情報のインデントに意図をコメントする ([872a6ae](https://github.com/kitta81/todo-app/commit/872a6aeb300cfd6568c26232191b1f9565991e40))
* 編集フォームのどの欄でもEnterで保存・Escapeでキャンセルできるようにする ([2f94cca](https://github.com/kitta81/todo-app/commit/2f94cca75a133d2abdcd784cb3ffe7848cb4d250))
* 編集フォームを縦積みにしてスマホでの崩れを直す ([5beb64f](https://github.com/kitta81/todo-app/commit/5beb64f8e053f034ef5dd40c004fb67cd921b1c4))
* 編集フォームを縦積みレイアウトにしてスマホでの崩れを直す ([5715d38](https://github.com/kitta81/todo-app/commit/5715d388bb3164a6e958dd5461272aea80ad8a53))
* 編集フォーム全体にキー操作を効かせ、タップしやすいサイズに揃える ([b686590](https://github.com/kitta81/todo-app/commit/b6865904f193af523664abb6dd83448b970c8f50))
