-- Jalankan script ini sekali di Supabase Dashboard -> SQL Editor -> New query -> Run

create table if not exists public.undian_config (
  id text primary key,
  prizes jsonb not null default '[]'::jsonb,
  active_prize_id text not null default '',
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.undian_participants (
  id text primary key,
  nokedatangan text not null,
  nama text not null,
  nohp text not null default '',
  status text not null default 'eligible',
  won_prize_id text,
  won_at text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.undian_winners (
  id text primary key,
  prize_id text not null,
  prize_name text not null,
  unit_index integer not null default 1,
  participant_id text not null,
  nokedatangan text not null,
  nama text not null,
  nohp text not null default '',
  won_at text not null,
  status text not null default 'valid'
);

-- Index bantu untuk urutan & query cepat
create index if not exists idx_undian_participants_order
  on public.undian_participants (sort_order, created_at);

create index if not exists idx_undian_winners_won_at
  on public.undian_winners (won_at);

-- Nonaktifkan RLS & beri akses anon/authenticated agar sinkronisasi langsung jalan tanpa login
alter table public.undian_config disable row level security;
alter table public.undian_participants disable row level security;
alter table public.undian_winners disable row level security;

grant usage on schema public to anon, authenticated;
grant all on table public.undian_config to anon, authenticated;
grant all on table public.undian_participants to anon, authenticated;
grant all on table public.undian_winners to anon, authenticated;
