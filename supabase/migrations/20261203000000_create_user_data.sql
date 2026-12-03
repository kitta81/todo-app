-- フェーズ1: ユーザーごとのデータ一式を保存する user_data テーブル（design.md §7.3）
-- データの持ち主は認証ユーザー（auth.users）とし、RLS で自分の行だけにアクセスを絞る
-- 注意: 適用後は Integrations → Data API で user_data テーブルを公開（exposed）すること。SQL Editor で作ったテーブルは自動では公開されず、公開しないとアプリから読み書きできない（design.md §7.3）

create table public.user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  schema_version integer not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

-- 自分の行だけ読み書きできる（防御の正はこの RLS。design.md §7.4）
create policy "user_data: select own row"
  on public.user_data for select
  using (auth.uid() = user_id);

create policy "user_data: insert own row"
  on public.user_data for insert
  with check (auth.uid() = user_id);

create policy "user_data: update own row"
  on public.user_data for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user_data: delete own row"
  on public.user_data for delete
  using (auth.uid() = user_id);
