-- Registered users: topics, default topic, alerts level, language and saved stories, one row per user.
-- Only the Vercel functions read this (service_role). Each function filters by the signed-in user's id.
create table if not exists profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  topics text[] not null default '{}',
  default_topic text,
  notify text not null default 'important' check (notify in ('off','important','all')),
  lang text not null default 'en' check (lang in ('en','he')),
  saved jsonb not null default '[]'::jsonb,  -- small story summaries, newest first, max 200
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table profiles enable row level security;
revoke all on profiles from anon, authenticated;
grant all on profiles to service_role;
