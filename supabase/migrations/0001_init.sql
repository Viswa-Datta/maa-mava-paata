-- Maa Mava Paata: initial schema
-- Run this in the Supabase SQL editor (or with `supabase db push`).

create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------
-- Songs: one row per song (brief, lyrics, critique, music style)
-- ---------------------------------------------------------------
create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled',
  brief jsonb not null,
  concept jsonb,
  hook_options jsonb,
  lyrics jsonb not null,          -- { title, sections: [...], arrangement: [...] }
  critique jsonb,
  music_style jsonb,              -- { genre, tempo_bpm, instruments, vocal, mood, description }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists songs_user_idx on public.songs(user_id, created_at desc);

alter table public.songs enable row level security;
create policy "songs: owner select" on public.songs for select using (auth.uid() = user_id);
create policy "songs: owner insert" on public.songs for insert with check (auth.uid() = user_id);
create policy "songs: owner update" on public.songs for update using (auth.uid() = user_id);
create policy "songs: owner delete" on public.songs for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------
-- Takes: each audio generation attempt for a song
-- ---------------------------------------------------------------
create table if not exists public.song_takes (
  id uuid primary key default gen_random_uuid(),
  song_id uuid not null references public.songs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  model text not null,
  script text not null default 'telugu',   -- 'telugu' | 'roman'
  fal_request_id text,
  status text not null default 'queued',   -- queued | processing | done | failed
  audio_path text,                          -- path inside the 'songs' storage bucket
  error text,
  created_at timestamptz not null default now()
);
create index if not exists takes_song_idx on public.song_takes(song_id, created_at desc);
create index if not exists takes_user_day_idx on public.song_takes(user_id, created_at);

alter table public.song_takes enable row level security;
create policy "takes: owner select" on public.song_takes for select using (auth.uid() = user_id);
create policy "takes: owner insert" on public.song_takes for insert with check (auth.uid() = user_id);
create policy "takes: owner update" on public.song_takes for update using (auth.uid() = user_id);
create policy "takes: owner delete" on public.song_takes for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------
-- Literature: PUBLIC-DOMAIN Telugu works only (Annamayya, Vemana,
-- Tyagaraja, Potana ...). Used as imagery inspiration, never copied.
-- ---------------------------------------------------------------
create table if not exists public.literature (
  id bigserial primary key,
  slug text unique not null,
  author text not null,
  work text,
  title text not null,
  text text not null,
  notes text,                      -- meaning / themes in English
  themes text[] default '{}',
  embedding extensions.vector(768)
);

alter table public.literature enable row level security;
create policy "literature: signed-in read" on public.literature
  for select using (auth.role() = 'authenticated');

create or replace function public.match_literature(
  query_embedding extensions.vector(768),
  match_count int default 3
)
returns table (id bigint, author text, work text, title text, text text, notes text, similarity float)
language sql stable
set search_path = public, extensions
as $$
  select l.id, l.author, l.work, l.title, l.text, l.notes,
         1 - (l.embedding <=> query_embedding) as similarity
  from public.literature l
  where l.embedding is not null
  order by l.embedding <=> query_embedding
  limit match_count;
$$;

-- ---------------------------------------------------------------
-- Storage: private bucket, each user only touches their own folder
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('songs', 'songs', false)
on conflict (id) do nothing;

create policy "songs bucket: owner read" on storage.objects for select
  using (bucket_id = 'songs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "songs bucket: owner write" on storage.objects for insert
  with check (bucket_id = 'songs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "songs bucket: owner update" on storage.objects for update
  using (bucket_id = 'songs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "songs bucket: owner delete" on storage.objects for delete
  using (bucket_id = 'songs' and (storage.foldername(name))[1] = auth.uid()::text);
