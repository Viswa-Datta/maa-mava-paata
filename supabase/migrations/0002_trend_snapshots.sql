-- Cached "trend radar" results: what young Telugu people and the world are
-- talking about right now. Refreshed at most every 12 hours by the app.
create table if not exists public.trend_snapshots (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  items jsonb not null,
  sources jsonb not null default '[]'::jsonb
);
create index if not exists trend_snapshots_created_idx on public.trend_snapshots(created_at desc);

alter table public.trend_snapshots enable row level security;
create policy "trends: signed-in read" on public.trend_snapshots
  for select to authenticated using (true);
create policy "trends: signed-in insert" on public.trend_snapshots
  for insert to authenticated with check (true);
