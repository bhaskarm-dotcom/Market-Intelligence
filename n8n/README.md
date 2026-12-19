# n8n workflows

Exported from the live n8n instance. Instance-specific values are replaced with placeholders; no secrets are stored here.

| File | Trigger | Purpose |
|---|---|---|
| `00-error-alerts` | Error Trigger | Posts a failure alert (workflow, node, short error, execution link) to Slack |
| `01-market-quotes` | every 5 min, market hours | Nifty 50, Bank Nifty, Sensex, India VIX quotes -> `market_snapshots` |
| `02-option-chain` | every 5 min, market hours | Nifty, Bank Nifty, Sensex option chains -> `option_chain_snapshots` (PCR, max pain per index) |
| `03-participant-reports` | manual | Adapter for an official/licensed FII/DII report source -> `participant_reports` |
| `04-ai-insights` | every 5 min, market hours | OpenAI summary of recent snapshots -> `market_insights` |
| `05-whatsapp-notification` | manual | Sends an approved WhatsApp template and logs delivery -> `whatsapp_delivery_log` |
| `06-data-health-monitor` | every 10 min, market hours | Reports whether the latest snapshot is fresh |
| `07-index-daily-candles` | weekdays 16:00 IST | Daily candles for Nifty, Bank Nifty, Sensex, VIX -> `index_daily_candles` (dashboard "Last week" panel) |
| `08-weekly-options-macro` | Saturdays 10:00 IST | Last week's Nifty option candles (3 strikes, calls and puts) vs VIX and crude oil mini -> `weekly_option_macro` (option-chain page panel) |

01, 02, 04 and 06 first call Upstox `/v2/market/status/NSE` and only continue when the status is `NORMAL_OPEN`, so weekends, holidays and out-of-hours runs do nothing.

## Importing
1. n8n -> Workflows -> Import from file, one file at a time. Import `00-error-alerts` first.
2. Replace the placeholders:
   - `REPLACE_PROJECT_REF` - Supabase project ref (in the Supabase URL)
   - `REPLACE_WITH_TEAM_UUID` - the `public.teams.id` of your team
   - `REPLACE_WITH_SLACK_CHANNEL_ID` - Slack channel ID (00 only)
   - 03: `report_source_url`; 05: Meta phone number ID, recipient, Graph version, and an access-token credential
3. Re-link credentials (exported by name only):
   - `Custom Auth account` - Upstox: header `Authorization: Bearer <token>` (standard tokens expire daily)
   - `Custom Auth account 2` - Supabase: headers `apikey` and `Authorization: Bearer <service-role key>`
   - `Custom Auth account 3` - OpenAI: header `Authorization: Bearer <key>`
   - `Slack account 18` - Slack app that is a member of the alert channel
4. Publish `00-error-alerts`, then set it as the *Error workflow* in the settings of 01, 02, 04, 06, 07 and 08 (its ID is instance-specific, so the link is not exported).
5. Publish the collectors.

Never commit tokens or the Supabase service-role key.

07 and 08 read Upstox historical candles; 08 also downloads the public MCX instrument list to find the crude oil mini future. They need the Supabase tables added at the end of `supabase/schema.sql` (`index_daily_candles`, `weekly_option_macro`).
