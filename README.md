# Jaunt Calendar

Shared trip calendar for the people on a trip. One calendar, from one person to a group of ten, always in sync.

Canonical site: **https://jauntcal.app**. `travelcalendar.space` and `www.travelcalendar.space` 308 there and keep the path and query (`next.config.mjs` host redirects).

Backend is Convex (Auth, database, and realtime). The package manager is pnpm.

## Local development

Node.js 22. Dev server: **http://localhost:59316** (do not use port 3000).

```bash
pnpm install
pnpm dev:convex   # terminal A
pnpm dev          # terminal B
```

Or both: `pnpm dev:all`.

Copy [`.env.example`](.env.example) to `.env.local` and set `NEXT_PUBLIC_CONVEX_URL` (and `NEXT_PUBLIC_CONVEX_SITE_URL`) from `npx convex dev`. Convex deployment env, not Next env, holds `SITE_URL`, Google OAuth, and the Resend OTP key. Local `SITE_URL` is `http://localhost:59316`. Production Convex `SITE_URL` is `https://www.jauntcal.app`. `www.jauntcal.app` 308s to https://jauntcal.app and keeps the query. The Google redirect URI stays on `https://<deployment>.convex.site/api/auth/callback/google`.

## Checks

`pnpm lint`, `pnpm typecheck`, `pnpm build`, and `pnpm test:smoke`.

Pull requests use `.github/pull_request_template.md` (**Summary**, **Verification**, **Blast Radius**). CI job `checks` waits on lint, unit tests, typecheck, `pnpm build`, and Playwright across Chromium, Firefox, WebKit, iPhone, and Pixel. Same-repo PRs squash-merge after `checks` passes. Forks stay manual. A pull request body edit re-checks the headings and does not re-run the suite when that commit is already green.

## Deploy

Convex production deploys from `main` when `convex/**` changes (`.github/workflows/convex-deploy.yml`, secret `CONVEX_DEPLOY_KEY`).

Vercel project `travelcalendar.space` builds the Next app. `scripts/vercel-ignore-build.sh` skips preview builds for `dependabot/` and `cursor/` branches, and skips a build when the commit does not change the app. `travelcalendar.space` and `www.travelcalendar.space` 308 to https://jauntcal.app from `next.config.mjs` host redirects and keep the path and query. `ourcalendar.space` and `www.ourcalendar.space` 308 the same way from `vercel.json`. Localhost and Vercel preview hosts are not in those host lists.

## MCP

Trip and item tools live in [`mcp/travel-calendar`](mcp/travel-calendar/README.md). Every call sends `host` as `X-Travel-Calendar-Host`. `create_trip`, `update_trip`, and the item write tools propose a change. A different person confirms it before it becomes the shared plan. `trips_join` and `trips_set_theme_pack` write immediately. `confirm_pending` returns a glance link. `trips_search` filters by date, place, or status. A propose-only key cannot confirm.

Tools: `check_access`, `list_trips`, `trips_get`, `trips_search`, `trips_join`, `trips_set_theme_pack`, `create_trip`, `update_trip`, `trips_archive`, `trips_propose`, `trips_confirm`, `trips_reject`, `items_list`, `items_get`, `items_add`, `items_update`, `items_remove`, `items_propose`, `items_confirm`, `confirm_pending`, `get_trip_bundle`.

That package pins the same pnpm as the root (`packageManager`) and has its own lockfile.
