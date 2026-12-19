
-- Indian Market Intelligence: Supabase foundation
-- Run in Supabase SQL Editor. Review team membership and RLS before production.
create extension if not exists pgcrypto;

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.team_memberships (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member','viewer')),
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create or replace function public.is_team_member(check_team_id uuid)
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.team_memberships tm
    where tm.team_id = check_team_id and tm.user_id = auth.uid()
  );
$$;

create table if not exists public.market_instruments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  symbol text not null,
  display_name text not null,
  instrument_key text not null,
  segment text,
  instrument_type text,
  is_active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(team_id, instrument_key)
);

create table if not exists public.market_snapshots (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  instrument_key text not null,
  symbol text not null,
  last_price numeric,
  change_value numeric,
  change_percent numeric,
  open_price numeric,
  high_price numeric,
  low_price numeric,
  previous_close numeric,
  volume bigint,
  provider text not null default 'upstox',
  data_status text not null default 'valid',
  source_timestamp timestamptz,
  fetched_at timestamptz not null default now(),
  raw_payload jsonb not null default '{}'::jsonb
);
create index if not exists market_snapshots_team_symbol_time_idx
  on public.market_snapshots(team_id, symbol, fetched_at desc);

create table if not exists public.option_chain_snapshots (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  underlying_key text not null,
  underlying_symbol text not null,
  expiry_date date not null,
  strike_price numeric not null,
  call_ltp numeric,
  call_oi bigint,
  call_prev_oi bigint,
  call_volume bigint,
  call_iv numeric,
  call_delta numeric,
  put_ltp numeric,
  put_oi bigint,
  put_prev_oi bigint,
  put_volume bigint,
  put_iv numeric,
  put_delta numeric,
  underlying_spot numeric,
  pcr numeric,
  max_pain numeric,
  fetched_at timestamptz not null default now(),
  raw_payload jsonb not null default '{}'::jsonb
);
create index if not exists option_chain_team_underlying_expiry_time_idx
  on public.option_chain_snapshots(team_id, underlying_symbol, expiry_date, fetched_at desc);

create table if not exists public.participant_reports (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  report_type text not null check (report_type in ('fii','dii','participant_oi','participant_volume','other')),
  segment text,
  participant_category text,
  instrument_category text,
  long_contracts bigint,
  short_contracts bigint,
  net_contracts bigint,
  long_value numeric,
  short_value numeric,
  net_value numeric,
  report_date date not null,
  published_at timestamptz,
  source text not null,
  freshness_status text not null default 'published_report',
  raw_payload jsonb not null default '{}'::jsonb,
  ingested_at timestamptz not null default now(),
  unique(team_id, report_type, segment, participant_category, instrument_category, report_date, source)
);
create index if not exists participant_reports_team_date_idx
  on public.participant_reports(team_id, report_date desc);

create table if not exists public.market_insights (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  scope text not null,
  summary text not null,
  observations jsonb not null default '[]'::jsonb,
  caveats jsonb not null default '[]'::jsonb,
  model text,
  input_snapshot_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists market_insights_team_created_idx
  on public.market_insights(team_id, created_at desc);

create table if not exists public.market_alerts (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  alert_type text not null,
  symbol text,
  severity text not null default 'info' check (severity in ('info','warning','critical')),
  title text not null,
  message text not null,
  trigger_value numeric,
  observed_value numeric,
  source_timestamp timestamptz,
  dedupe_key text,
  status text not null default 'open' check (status in ('open','acknowledged','resolved')),
  created_at timestamptz not null default now(),
  unique(team_id, dedupe_key)
);

create table if not exists public.whatsapp_delivery_log (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  recipient_masked text,
  template_name text,
  message_type text,
  provider_message_id text,
  delivery_status text not null default 'queued',
  error_message text,
  related_alert_id bigint references public.market_alerts(id) on delete set null,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  default_team_id uuid references public.teams(id) on delete set null,
  whatsapp_enabled boolean not null default true,
  dashboard_timezone text not null default 'Asia/Kolkata',
  notification_settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- RLS: authenticated team members can read team data. Writes should normally be
-- performed by trusted n8n workflows using the Supabase service-role key.
do $$
declare t text;
begin
  foreach t in array array[
    'market_instruments','market_snapshots','option_chain_snapshots',
    'participant_reports','market_insights','market_alerts','whatsapp_delivery_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists team_read on public.%I', t);
    execute format('create policy team_read on public.%I for select to authenticated using (public.is_team_member(team_id))', t);
  end loop;
end $$;

alter table public.teams enable row level security;
drop policy if exists team_member_read on public.teams;
create policy team_member_read on public.teams for select to authenticated
using (public.is_team_member(id));

alter table public.team_memberships enable row level security;
drop policy if exists membership_read on public.team_memberships;
create policy membership_read on public.team_memberships for select to authenticated
using (user_id = auth.uid() or public.is_team_member(team_id));

alter table public.user_preferences enable row level security;
drop policy if exists own_preferences on public.user_preferences;
create policy own_preferences on public.user_preferences for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Create a team and add users through the Supabase SQL editor after signup:
-- insert into public.teams(name) values ('Market Intelligence Team') returning id;
-- insert into public.team_memberships(team_id,user_id,role)
-- values ('<TEAM_UUID>','<AUTH_USER_UUID>','owner');
-- Add further members with role 'member' or 'viewer'.

-- Daily index candles (backfilled/refreshed by n8n workflow 07)
create table if not exists public.index_daily_candles (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  symbol text not null,
  instrument_key text not null,
  trade_date date not null,
  open_price numeric,
  high_price numeric,
  low_price numeric,
  close_price numeric,
  volume bigint,
  provider text not null default 'upstox',
  ingested_at timestamptz not null default now(),
  unique (team_id, symbol, trade_date)
);
create index if not exists index_daily_candles_team_symbol_date_idx
  on public.index_daily_candles(team_id, symbol, trade_date desc);
alter table public.index_daily_candles enable row level security;
drop policy if exists team_read on public.index_daily_candles;
create policy team_read on public.index_daily_candles for select to authenticated
  using (public.is_team_member(team_id));
grant select, insert, update on public.index_daily_candles to service_role;
grant select on public.index_daily_candles to authenticated;

-- Weekly Nifty options vs VIX / crude analysis (n8n workflow 08)
create table if not exists public.weekly_option_macro (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  underlying_symbol text not null,
  trade_date date not null,
  expiry_date date not null,
  atm_strike numeric,
  nifty_close numeric, nifty_pct numeric,
  vix_close numeric, vix_pct numeric,
  crude_symbol text, crude_close numeric, crude_pct numeric,
  legs jsonb not null default '[]'::jsonb,
  ingested_at timestamptz not null default now(),
  unique (team_id, underlying_symbol, trade_date, expiry_date)
);
create index if not exists weekly_option_macro_team_date_idx
  on public.weekly_option_macro(team_id, underlying_symbol, trade_date desc);
alter table public.weekly_option_macro enable row level security;
drop policy if exists team_read on public.weekly_option_macro;
create policy team_read on public.weekly_option_macro for select to authenticated
  using (public.is_team_member(team_id));
grant select, insert, update on public.weekly_option_macro to service_role;
grant select on public.weekly_option_macro to authenticated;
