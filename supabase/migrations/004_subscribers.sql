-- Email alert subscribers (alerts sent by api/alerts.js via Resend, triggered by n8n)
create table if not exists subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200),
  topics text[] not null default '{}',
  level text not null default 'important' check (level in ('important','all')),
  lang text not null default 'en' check (lang in ('en','he')),
  token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table subscribers enable row level security;
alter table stories add column if not exists alerted_at timestamptz;
