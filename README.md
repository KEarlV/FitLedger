# FitLedger

A mobile-first fitness, nutrition and food-budget companion built around sustainable training, practical everyday tracking and user-controlled goals.

## Current application features

- **Account access:** Supabase email sign-up/sign-in, verification callback and password reset.
- **Overview:** daily nutrition and spending snapshot, saved workout-day consistency, recent activity and personal rank display.
- **Training:** workout builder, searchable exercise library, custom exercises, equipment preferences, reusable templates, weekly split planner, optional AI/smart suggestions, set/repetition/load logging, session completion and cloud-backed workout history.
- **Nutrition:** manual food diary entries with meal type, serving description, calories, protein, carbohydrates and fat; editable entries, confirmed deletion, quick-meal favorites, user-controlled daily targets, daily hydration check-ins that reset by local calendar date, seven-day summaries and date-selectable food history.
- **Budget:** daily expense logging, category tracking, confirmed deletion, a current-day spending summary and date-selectable transaction history with per-day expense totals.
- **Progress:** saved body-weight and optional waist check-ins, weekly comparisons, 30-day workout consistency and loaded-set trends, recent best loads, on-demand paginated lifetime personal records, nutrition summaries and private device-only progress photos.
- **Settings:** editable display name, account details, session sign-out and a paginated JSON export of account-owned food, budget, body and workout records plus supported local device data.
- **Responsive UI:** mobile bottom navigation, desktop sidebar, touch-sized controls, keyboard skip navigation, clear focus states, transitions and reduced-motion support. Settings is available from the sidebar and profile control.
- **PWA:** web app manifest, branded install icon and standalone display metadata. Offline caching is not enabled yet; authenticated fitness data is not cached by a service worker.
- **Persistence:** browser localStorage plus Supabase profile-state sync and dedicated tables for food, budget, body metrics, workout sessions and workout sets.

## Data and privacy notes

- Nutrition totals count only food entries the user saves. Manual nutrition values are estimates unless a verified food database is integrated. Hydration counts are device/profile-synced and reset when the local calendar date changes.
- Calorie and macro targets are optional user-entered tracking preferences, not personalized medical prescriptions.
- Body weight and optional waist measurements are stored together as one check-in when submitted together.
- Workout consistency counts distinct local calendar days with at least one saved workout session. A rest day is part of sustainable training; the streak is descriptive, not a target.
- Progress photos and quick meals are saved locally in the current browser under the signed-in user ID. They are not uploaded to Supabase or included in cross-device sync; account-scoped copies are included in an explicit JSON export when available.
- App-state backups, active workout-builder drafts, quick meals and progress photos use user-scoped localStorage keys, preventing one account from restoring another account’s session or private device media. Earlier unscoped backups are retained separately and can be downloaded only after an ownership warning; they are never automatically imported.
- Personal data export contains private account records and device-local settings/photos. Store the downloaded JSON securely; no records are deleted by exporting.
- XP and ranks are a local motivational feature, not a verified measure of health or fitness. Server-authoritative XP and achievements remain future work.
- The AI workout suggestion endpoint requires an authenticated Supabase user, validates the supplied exercise list, and never assigns a working weight automatically.

## Stack

Next.js App Router, React, TypeScript, Tailwind CSS v4, Framer Motion, Lucide React, Supabase Auth and Postgres, and Recharts.

## Run locally

```bash
npm install
npm run dev
```

Available scripts:

- `npm run build` — production build, including Next.js lint/type validation.
- `npm run lint` — ESLint.
- `npm test` — built-in Node regression tests for rank thresholds, XP normalization, progress bounds and monotonic rank progression (Node 22.18+).

## Backend

Supabase project URL and publishable key are supplied through environment variables:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SITE_URL` (configured origin used for Auth redirects)

The AI workout suggestion endpoint optionally uses `OPENAI_API_KEY` and `OPENAI_MODEL`. Never expose a Supabase service-role key or OpenAI API key in browser code.

## API

- `GET /api/progression?xp=500` returns a rank calculation.
- `POST /api/progression` validates and calculates a rank response; it does not persist XP.
- `POST /api/workout-suggestions` generates a conservative session for an authenticated user when an OpenAI key is configured. A local smart-suggestion fallback remains available in the client.
- `GET /api/health` returns a basic service health response.

## Remaining priorities

- Complete real-device QA for authentication, account switching, Supabase persistence, responsive layouts and PWA installation.
- Add richer date/category filters and summaries for long food and budget histories.
- Review private Supabase Storage for optional progress-photo sync, including storage and row-level security policies.
- Replace local-only XP with server-validated, idempotent progression.
- Design privacy-safe offline behavior before caching authenticated fitness data.
- Add account-data deletion only after retention, identity verification and irreversible-action safeguards are defined.
- Add automated tests for account-scoped storage, pagination boundaries, hydration date rollover and workout-history calculations.
