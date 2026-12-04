-- Optional Postgres schema for async daily gauntlet & leaderboard persistence
create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  handle text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists daily_challenges (
  seed text primary key,
  challenge_date date not null unique,
  gauntlet_json jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists battle_runs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references players(id) on delete cascade,
  seed text not null,
  is_daily boolean not null default true,
  deck_ids text[] not null check (cardinality(deck_ids) = 5),
  status text not null check (status in ('victory', 'defeat', 'forfeit')),
  turns_taken integer not null check (turns_taken > 0),
  hp_remaining integer not null check (hp_remaining >= 0),
  score integer not null check (score >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_battle_runs_seed_score on battle_runs (seed, score desc, turns_taken asc);
create index if not exists idx_battle_runs_player on battle_runs (player_id, created_at desc);
