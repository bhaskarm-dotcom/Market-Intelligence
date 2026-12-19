# India Market Intelligence

Monitoring and analytics for Nifty 50, Bank Nifty, Sensex and India VIX: live quotes, option chains (PCR, max pain, OI), AI summaries, and a team dashboard. It is a monitoring tool only; it does not place orders. AI output is grounded in stored data and is not trading advice.

## Architecture

```
Upstox API ──> n8n workflows ──> Supabase (Postgres + Auth + RLS) ──> Next.js dashboard
                  │                       ▲
                  ├─> OpenAI (summaries) ─┘
                  └─> Slack (failure alerts)
```

| Folder | What it holds |
|---|---|
| `supabase/` | `schema.sql`: tables, indexes, row-level security |
| `n8n/` | Workflow exports (00–06) and import steps, see `n8n/README.md` |
| `dashboard/` | Next.js app: sign-in, market snapshots, AI insight, option chain |
| `docs/` | `IMPLEMENTATION-ORDER.md`: detailed notes and data-safety rules |

## Setup order

### 1. Supabase
1. Create a project and run `supabase/schema.sql` in the SQL Editor.
2. Authentication -> Users -> Add user (tick *Auto-confirm*) for each teammate.
3. Create a team and memberships (SQL Editor):
   ```sql
   insert into public.teams(name) values ('Market Intelligence Team') returning id;
   insert into public.team_memberships(team_id, user_id, role)
   values ('<TEAM_UUID>', '<AUTH_USER_UUID>', 'owner');   -- roles: owner | member | viewer
   ```
4. Keep the **service-role key** for n8n only. The dashboard uses the anon key and relies on RLS.

### 2. Upstox
1. Create an app in the Upstox developer console.
2. Generate an access token. Standard tokens expire daily (about 03:30 IST); an Analytics token lasts longer and is enough, since everything here is read-only.

### 3. n8n
Follow `n8n/README.md`. In short:
1. Create credentials (Custom Auth): Upstox, Supabase service role, OpenAI. Plus Slack for alerts.
2. Import `00-error-alerts` first, publish it, then import 01–08.
3. Fill the `REPLACE_…` placeholders (project ref, team UUID, Slack channel ID).
4. Set `00` as the error workflow on 01, 02, 04, 06, 07 and 08.
5. Run 01 and 02 manually once and check rows in Supabase, then publish the schedules. Run 07 and 08 once to backfill the weekly panels, then publish them too.
6. 03 (FII/DII) needs an official or licensed report source; 05 (WhatsApp) needs an approved Meta template. Both are manual and optional.

All scheduled workflows check Upstox market status first and do nothing when NSE is closed (weekends, holidays, outside 09:15–15:30 IST).

### 4. Dashboard
```bash
cd dashboard
cp .env.example .env.local     # set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev                    # http://localhost:3000, option chain at /options
```
Sign in with a Supabase user that has a `team_memberships` row, otherwise pages show "Sign in / RLS setup required". Never put the service-role key in the dashboard.

### 5. Before sharing with a team
- Host the dashboard (for example Vercel) with the two public env vars.
- Test RLS with two users from different teams.
- Add a data-retention rule for `option_chain_snapshots` (about 40,000 rows per trading day).

## Data notes
- Quotes: `market_snapshots`, with `data_status` `valid`, `stale` (source trade time older than 15 min) or `invalid`.
- Option chains: `option_chain_snapshots`, one row per strike. PCR is chain-level (total put OI / total call OI); max pain is the strike with the lowest total writer payout. Expiry is detected per index.
- FII/DII and participant reports are published end-of-day data, not live data.

## Secrets
Do not commit tokens, passwords, `.env.local` or `Credentials.txt` (all git-ignored). Keep secrets in n8n credentials or a password manager.
