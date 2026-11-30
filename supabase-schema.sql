-- SURVIVE cloud saves and leaderboard.
-- Paste this into Supabase SQL Editor after enabling Anonymous Sign-Ins.
-- This is safe to re-run. It does not remove legacy columns or existing scores.

create table if not exists public.player_saves (
    user_id uuid primary key references auth.users(id) on delete cascade,
    display_name text not null default 'Survivor'
        check (char_length(display_name) between 1 and 20),
    best_time integer not null default 0
        check (best_time between 0 and 86400),
    best_kills integer not null default 0
        check (best_kills between 0 and 100000),
    preferred_kit text not null default 'runner',
    updated_at timestamptz not null default now()
);

alter table public.player_saves
    add column if not exists preferred_kit text not null default 'runner';

alter table public.player_saves
    drop constraint if exists player_saves_preferred_kit_check;
alter table public.player_saves
    add constraint player_saves_preferred_kit_check
    check (preferred_kit in ('runner', 'warden', 'scavenger'));

create table if not exists public.leaderboard (
    user_id uuid primary key references auth.users(id) on delete cascade,
    display_name text not null default 'Survivor'
        check (char_length(display_name) between 1 and 20),
    best_time integer not null
        check (best_time between 1 and 86400),
    best_kills integer not null default 0
        check (best_kills between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists leaderboard_best_time_idx
    on public.leaderboard (best_time desc, best_kills desc);

alter table public.player_saves enable row level security;
alter table public.leaderboard enable row level security;

revoke all on public.player_saves from anon, authenticated;
revoke all on public.leaderboard from anon, authenticated;
grant select, insert, update on public.player_saves to authenticated;
grant select, insert, update on public.leaderboard to authenticated;
grant select on public.leaderboard to anon;

drop policy if exists "read own save" on public.player_saves;
create policy "read own save"
    on public.player_saves for select to authenticated
    using ((select auth.uid()) = user_id);

drop policy if exists "insert own save" on public.player_saves;
create policy "insert own save"
    on public.player_saves for insert to authenticated
    with check ((select auth.uid()) = user_id);

drop policy if exists "update own save" on public.player_saves;
create policy "update own save"
    on public.player_saves for update to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

drop policy if exists "read leaderboard" on public.leaderboard;
create policy "read leaderboard"
    on public.leaderboard for select to anon, authenticated
    using (true);

drop policy if exists "insert own leaderboard row" on public.leaderboard;
create policy "insert own leaderboard row"
    on public.leaderboard for insert to authenticated
    with check ((select auth.uid()) = user_id);

drop policy if exists "update own leaderboard row" on public.leaderboard;
create policy "update own leaderboard row"
    on public.leaderboard for update to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);
