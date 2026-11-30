-- Alerts are for account holders only (Ori's choice, 2026-11-30): settings live on profiles,
-- so the separate subscribers table goes away and we stay at 3 tables (topics, stories, profiles).
alter table profiles add column if not exists unsub_token uuid not null default gen_random_uuid();
create unique index if not exists profiles_unsub_token on profiles (unsub_token);
drop table if exists subscribers;
