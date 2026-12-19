# Phase 2 implementation order

## 1. Supabase
1. Create a Supabase project.
2. Run `supabase/schema.sql` in SQL Editor.
3. Create users through Supabase Auth.
4. Create a team in `public.teams`, then add user UUIDs to `team_memberships`.
5. Copy the team UUID for the n8n workflow configuration.
6. Keep the service-role key only in n8n credentials / server-side configuration.

## 2. n8n Cloud credentials and workflow imports
Import the six JSON files in `n8n/`. Replace all `REPLACE_*` values.
- Upstox: use an Upstox Analytics token / authorized API token in the Authorization header.
- Supabase: project URL and service-role key in HTTP Request nodes. Do not expose this key to the dashboard.
- OpenAI: API key in the OpenAI HTTP Request node; validate response mapping.
- Meta: use a currently supported Graph API version, approved template name, recipient in E.164 format and the exact template component parameters.
- Participant report workflow: configure an official/licensed report adapter and map its published date and category fields. It is intentionally an adapter, not a fabricated NSE endpoint.

## 3. Critical mapping work before activation
- Verify Upstox instrument keys against the current instrument master.
- Confirm the quote endpoint response and map symbol, last price, net change, OHLC, volume and source timestamps.
- Complete option-chain mapping for calls/puts and compute PCR / OI changes from consistent fields.
- The current starter option-chain normalizer is intentionally incomplete.
- Add team_id to every inserted row.
- Add a workflow error branch and alert on failures.
- Keep schedules aligned to Asia/Kolkata; skip exchange holidays and distinguish pre-market from regular session.
- Do not treat FII/DII or participant reports as five-minute live data.

## 4. WhatsApp template
Create and get approval for a utility template in WhatsApp Manager. Template body components must match the placeholders used in the HTTP Request node. A business-initiated message outside the customer-service window requires an approved template.

## 5. Dashboard
1. Follow `dashboard/README.md`.
2. Add Supabase Auth login and route protection before inviting teammates.
3. Create a team and membership records.
4. Validate RLS with two test users from different teams.
5. Build charts and detailed report/option-chain pages after confirming data mapping.

## Data safety
This is a monitoring and analytics system, not an execution or order-placement system. AI output must be grounded in stored source data, show report dates and data freshness, and avoid guaranteed predictions or personalized trading instructions.
