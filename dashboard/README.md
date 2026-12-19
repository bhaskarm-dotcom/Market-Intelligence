# India Market Intelligence Dashboard

## Setup
1. Install Node.js 20+.
2. Copy `.env.example` to `.env.local`.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Run `npm install`, then `npm run dev`.
5. Open http://localhost:3000.

## Authentication / team access
This starter uses the Supabase anon key and relies on RLS. Before exposing it to a team:
- Enable Supabase Email or SSO authentication.
- Add a login flow and protect dashboard routes (recommended next implementation task).
- Create a team and insert each authenticated user's UUID into `team_memberships`.
- Ensure all workflow inserts include the correct `team_id`.
- Never put the Supabase service-role key in Next.js or any browser bundle.

The initial page is a data-connected dashboard scaffold. Charts, login screens, team administration, option-chain tables and filters are planned build-outs; no live data is fabricated.
