-- PredictSphere Database Schema
-- Run in Supabase SQL Editor

-- ── FOOTBALL MATCHES ─────────────────────────────────────────
create table if not exists ps_matches (
  id            uuid default gen_random_uuid() primary key,
  home_team     text not null,
  away_team     text not null,
  competition   text not null default 'Premier League',
  match_date    timestamptz not null,
  status        text not null default 'open', -- open|live|finished
  home_score    integer,
  away_score    integer,
  result        text, -- 'home'|'away'|'draw'
  total_staked  integer default 0,
  created_at    timestamptz default now()
);

-- ── PREDICTIONS ───────────────────────────────────────────────
create table if not exists ps_predictions (
  id            uuid default gen_random_uuid() primary key,
  match_id      uuid references ps_matches(id) on delete cascade,
  player_addr   text not null,
  player_name   text,
  prediction    text not null, -- 'home'|'away'|'draw'
  home_score    integer,
  away_score    integer,
  stake         integer not null default 10,
  status        text default 'pending', -- pending|won|lost
  payout        integer default 0,
  tx_id         text,
  created_at    timestamptz default now()
);

-- ── GAME ROUNDS (Aviator + Dice) ─────────────────────────────
create table if not exists ps_rounds (
  id            uuid default gen_random_uuid() primary key,
  game_type     text not null, -- 'aviator'|'dice'
  player_addr   text not null,
  player_name   text,
  stake         integer not null,
  result        jsonb, -- game-specific result data
  outcome       text, -- 'win'|'loss'
  payout        integer default 0,
  multiplier    numeric(6,2) default 1.0,
  tx_id         text,
  created_at    timestamptz default now()
);

-- ── LEADERBOARD VIEW ─────────────────────────────────────────
create table if not exists ps_leaderboard (
  player_addr   text primary key,
  player_name   text,
  total_wagered integer default 0,
  total_won     integer default 0,
  total_games   integer default 0,
  predictions_won integer default 0,
  updated_at    timestamptz default now()
);

-- ── RLS ──────────────────────────────────────────────────────
alter table ps_matches     enable row level security;
alter table ps_predictions enable row level security;
alter table ps_rounds      enable row level security;
alter table ps_leaderboard enable row level security;

create policy "Public read ps_matches"     on ps_matches     for select using (true);
create policy "Public insert ps_matches"   on ps_matches     for insert with check (true);
create policy "Public update ps_matches"   on ps_matches     for update using (true);
create policy "Public read ps_predictions" on ps_predictions for select using (true);
create policy "Public insert ps_predictions" on ps_predictions for insert with check (true);
create policy "Public update ps_predictions" on ps_predictions for update using (true);
create policy "Public read ps_rounds"      on ps_rounds      for select using (true);
create policy "Public insert ps_rounds"    on ps_rounds      for insert with check (true);
create policy "Public read ps_leaderboard" on ps_leaderboard for select using (true);
create policy "Public upsert ps_leaderboard" on ps_leaderboard for insert with check (true);
create policy "Public update ps_leaderboard" on ps_leaderboard for update using (true);

-- ── SEED MATCHES ─────────────────────────────────────────────
insert into ps_matches (home_team, away_team, competition, match_date, status) values
('Manchester City',  'Arsenal',           'Premier League',    now() + interval '2 hours',   'open'),
('Liverpool',        'Chelsea',           'Premier League',    now() + interval '4 hours',   'open'),
('Real Madrid',      'Barcelona',         'La Liga',           now() + interval '1 day',     'open'),
('Bayern Munich',    'Borussia Dortmund', 'Bundesliga',        now() + interval '2 days',    'open'),
('PSG',              'Lyon',              'Ligue 1',           now() + interval '3 days',    'open'),
('Inter Milan',      'Juventus',          'Serie A',           now() + interval '4 days',    'open'),
('Manchester United','Tottenham',         'Premier League',    now() + interval '5 days',    'open'),
('Atletico Madrid',  'Sevilla',           'La Liga',           now() + interval '6 days',    'open');
