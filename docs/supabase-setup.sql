-- Schachrätsel: Datenbank für Mehrspieler (Bestenliste, Freunde, Fortschritt)
-- In Supabase: SQL Editor > New query > alles einfügen > Run
-- Kann jederzeit nochmal ausgeführt werden, vorhandene Spieler und Freunde bleiben erhalten.

create table if not exists public.players (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 20),
  avatar text not null default '♞' check (char_length(avatar) <= 40000),
  friend_code text not null unique check (friend_code ~ '^[A-Z0-9]{6}$'),
  rating int not null default 100,
  peak_rank int not null default 0,
  level int not null default 1,
  xp int not null default 0,
  solved int not null default 0,
  failed int not null default 0,
  streak int not null default 0,
  best_streak int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.friends (
  player_id uuid not null references public.players (id) on delete cascade,
  friend_id uuid not null references public.players (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (player_id, friend_id),
  check (player_id <> friend_id)
);

create table if not exists public.daily_stats (
  player_id uuid not null references public.players (id) on delete cascade,
  day date not null,
  solved int not null default 0,
  failed int not null default 0,
  rating int not null,
  primary key (player_id, day)
);

alter table public.players enable row level security;
alter table public.friends enable row level security;
alter table public.daily_stats enable row level security;

-- Spieler: alle dürfen lesen (Bestenliste), jeder schreibt nur sich selbst
drop policy if exists players_read on public.players;
drop policy if exists players_insert on public.players;
drop policy if exists players_update on public.players;
create policy players_read on public.players for select using (true);
create policy players_insert on public.players for insert with check (auth.uid() = id);
create policy players_update on public.players for update using (auth.uid() = id) with check (auth.uid() = id);

-- Bestenliste und Freunde schnell finden
create index if not exists players_rating_idx on public.players (rating desc);
create index if not exists friends_friend_idx on public.friends (friend_id);

-- Freunde: nur die eigenen sehen und löschen; hinzufügen über add_friend()
drop policy if exists friends_read on public.friends;
drop policy if exists friends_delete on public.friends;
create policy friends_read on public.friends for select using (auth.uid() = player_id);
-- löschen dürfen beide Seiten, damit eine Freundschaft auch auf beiden Seiten endet
create policy friends_delete on public.friends for delete using (auth.uid() in (player_id, friend_id));
drop policy if exists friends_read_reverse on public.friends;
create policy friends_read_reverse on public.friends for select using (auth.uid() = friend_id);

-- Tagesstatistik: alle dürfen lesen (Vergleich), jeder schreibt nur sich selbst
drop policy if exists daily_read on public.daily_stats;
drop policy if exists daily_insert on public.daily_stats;
drop policy if exists daily_update on public.daily_stats;
create policy daily_read on public.daily_stats for select using (true);
create policy daily_insert on public.daily_stats for insert with check (auth.uid() = player_id);
create policy daily_update on public.daily_stats for update using (auth.uid() = player_id) with check (auth.uid() = player_id);

-- Freund per Code hinzufügen (in beide Richtungen)
create or replace function public.add_friend(code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  other uuid;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  select id into other from public.players where friend_code = upper(trim(code));
  if other is null then
    raise exception 'unknown code';
  end if;
  if other = auth.uid() then
    raise exception 'own code';
  end if;
  insert into public.friends (player_id, friend_id) values (auth.uid(), other) on conflict do nothing;
  insert into public.friends (player_id, friend_id) values (other, auth.uid()) on conflict do nothing;
  return other;
end;
$$;

revoke all on function public.add_friend(text) from public;
grant execute on function public.add_friend(text) to authenticated;

-- Tabellenrechte (neue Supabase-Projekte vergeben diese nicht mehr automatisch)
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.players to authenticated;
grant select, delete on public.friends to authenticated;
grant select, insert, update on public.daily_stats to authenticated;

-- Unsinnige Werte ablehnen (gilt für neue Einträge, vorhandene bleiben unangetastet)
alter table public.players drop constraint if exists players_sane;
alter table public.players add constraint players_sane check (
  rating between 100 and 5000 and peak_rank between 0 and 47 and level >= 1 and xp >= 0
  and solved >= 0 and failed >= 0 and streak >= 0 and best_streak >= 0
) not valid;
