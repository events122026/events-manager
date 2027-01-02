# Event Manager

Admin dashboard for managing Eventbrite events with HubSpot CRM sync and attendee notifications.

## Project Roles & Workflow

This repository is managed through a clear division of responsibilities between two AI agents and a human:

### Claude — Senior Full-Stack Developer (irishka2863)
- Implements features according to the current task in `.github/tasks/claude-task.json` (and the matching GitHub Issue created by the auto-issue workflow)
- Writes and maintains application code (backend, frontend, integrations)
- Creates a pull request of `claude` branch into `main` with:
  - What was completed
  - Files created or modified
  - Decisions made
  - Blockers or questions
  - Recommended next steps

### Grok — Project Manager (events122026)
- Reviews pull requests regularly to track development status
- Maintains the full multi-phase roadmap in `grok-plan.txt`
- **Assigns work by editing task files** (preferred over direct issue creation or editing `claude-instructions.txt`):
  - `.github/tasks/claude-task.json` — next focused work for Claude
  - `.github/tasks/human-task.json` — actions that require the human
- The GitHub Action `.github/workflows/auto-issue.yml` watches those files and automatically creates Issues (with the labels defined in the JSON) when they change
- Provides high-level guidance, prioritization, and course corrections

### Human in the Loop (irinamityugova)
- Reviews and updates multi-agent framework, protects the `live` branch and deployments, resolves issues requiring human attention, and manages `.env` files, API keys, and repository secrets (never exposed to AI prompts).
- Configures and authorizes third-party developer accounts, webhooks, and OAuth permissions for Eventbrite, HubSpot, and notification providers.
- Pulls updates to a local environment to verify UI/UX usability, test live API syncs, and diagnose edge-case bugs.
- Monitors Issues labeled `human` (and the task file) to unblock agents on business logic decisions, architectural trade-offs, and deployment approvals.
- Manages hosting environments, database provisioning, and production rollouts.

## Task files & automation

| File | Purpose |
|------|---------|
| `.github/tasks/claude-task.json` | Current focused prompt / next work for Claude. Schema: `{ "title", "body", "labels": ["claude"] }` |
| `.github/tasks/human-task.json` | Actions that require the human. Schema: `{ "title", "body", "labels": ["human"] }` |

## Key Files

| File | Purpose |
|------|---------|
| `grok-plan.txt` | Full multi-phase architecture and implementation roadmap (maintained by Grok) |
| `claude-instructions.txt` | Legacy focused prompt (kept for reference; prefer `.github/tasks/claude-task.json`) |
| `README.md` | This file – project overview and collaboration model |

## Configuration & Hardening

### Eventbrite Webhook Shared Secret (`EVENTBRITE_WEBHOOK_SECRET`)

The webhook endpoint (`POST /api/webhooks/eventbrite`) supports an optional shared secret for basic request authentication. Eventbrite’s public documentation does not currently specify a formal HMAC signature header or algorithm (see Phase 2C / issue #19 gap).

**How to configure:**
1. Set `EVENTBRITE_WEBHOOK_SECRET` in your environment (`.env.local` or deployment secrets). Choose a long random string.
2. When registering or updating the webhook in Eventbrite, append the secret to the endpoint URL as a query parameter:  
   `https://your-domain.com/api/webhooks/eventbrite?secret=YOUR_SECRET_HERE`  
   Alternatively, configure Eventbrite (or a proxy) to send the header `X-Webhook-Secret: YOUR_SECRET_HERE`.

**Current behavior:**
- When the env var is **unset**: the endpoint logs a warning and remains open (soft-fail). This is intentional for easier local/testing setup.
- When the env var is **set**: the request is rejected with HTTP 401 if the provided secret (query param or header) does not match. A warning is logged on rejection.

See the detailed comment at the top of `src/app/api/webhooks/eventbrite/route.ts` for implementation notes.

### Phase 3 Hardening Status (as of 2027-01-01)

**Done on main:**
- Proper `escapeHtml` in email notifications (`src/lib/email/notifications.ts`)
- Minimal admin login form + logout (`/login`, cookie/Bearer auth gate). Login page error feedback now uses the reusable `Alert` component (role="alert" / aria-live="assertive", Escape dismiss, never auto-hides) and the submit button uses `ActionButton` (loading label, spinner, disabled + aria-busy). On failure the secret input is focused for easier retry (#106). Login page also has a skip-to-main-content link (visually hidden until focused), a `<header>` landmark around the title, and a `<main id="main-content">` wrapping the form (#111).
- Events list page (`src/app/page.tsx`) has a skip-to-main-content link (visually hidden until focused), a `<header>` landmark for the title/actions, and a `<main id="main-content">` wrapping the primary content. The status filter has an explicit associated `<label htmlFor="status-filter">` (#107). Create (`src/app/events/new/page.tsx`) and edit (`src/app/events/[id]/page.tsx`) pages now match the same pattern: skip link, `<header>` for back-link/title/status, and `<main id="main-content">` wrapping alerts/form/ConfirmModal (#110). The skip-to-main + header + main landmarks pattern is now extracted into a reusable `PageLandmarks` component (`src/components/PageLandmarks.tsx`) used by the list, create, edit, and login pages for consistency (#114). The footer landmark / health-check link is now provided by the shared `PageFooter` component (`src/components/PageFooter.tsx`) on the list, create, edit, and login pages for consistency (#116, #118). The Health check link includes an `aria-label` announcing it opens in a new tab (#121).
- Optional webhook shared-secret check (above)
- Retry/backoff for HubSpot contact upserts and email sends
- Start < end date validation on create/edit
- Basic end-to-end outline: see `scripts/e2e-outline.md`
- Lightweight runnable verification script: `scripts/e2e-verify.mjs` (`node scripts/e2e-verify.mjs` for dry-run, `--real` to hit the API; optional `--with-refresh` exercises sync-from-eventbrite and soft-checks that `lastSyncedAt` is present and recent)
- Frontend success/error feedback via reusable `Alert` component (role/aria-live, keyboard dismiss via Escape, errors never auto-hide)
- Action buttons (Publish / Cancel / Delete / Refresh) show consistent specific loading text (Publishing… / Canceling… / Deleting… / Refreshing…) while busy on list and edit pages (including confirm modals) for better UX feedback (#73, building on #71 Refresh polish). These buttons also set `aria-busy="true"` while the action is in progress for improved screen-reader feedback (#77), and are explicitly disabled (native `disabled` + `aria-disabled="true"`) while loading to prevent double-clicks and improve keyboard/screen-reader behavior (#80). The loading/disabled/aria pattern is now centralized in the reusable `ActionButton` client component (`src/components/ActionButton.tsx`) used by both pages and their confirm modals (#82). ActionButton now includes a subtle visual loading indicator (inline Tailwind/SVG spinner) when busy (#84). The spinner respects prefers-reduced-motion (freezes via `motion-reduce:animate-none`) (#86). The inline Cancel/Delete confirmation modals on the list and edit pages have been extracted into a shared `ConfirmModal` client component (`src/components/ConfirmModal.tsx`) that reuses ActionButton for the confirm action (#99). ConfirmModal includes basic dialog a11y (Escape, roles, labelledby/describedby, initial focus on Cancel) and a lightweight focus trap that keeps Tab/Shift+Tab cycling inside the dialog (#102, #104).
- Optional `GET /api/health` endpoint (expanded readiness checks: presence of key env vars including FREE_ONLY_MODE; returns `{ ok, status, ready, checks, timestamp }` — never secret values)
- Temporary free-only ticket mode + dynamic category/subcategory/format lookups
- Lightweight unit tests covered by `npm run test:unit`:
  - free-only ticket payload (`scripts/ticket-payload.test.mjs`)
  - `withRetry` helper (`scripts/retry.test.mjs`; success, 5xx/429/network retries, exhaustion, non-retryable 4xx)
  - `escapeHtml` helper (`scripts/escape-html.test.mjs`; special characters, safe strings, empty/nullish, realistic event name+URL)
  - Eventbrite → local mapping for Refresh (`scripts/sync-mapping.test.mjs`; status variants draft/live/canceled/cancelled, date utc/local fallback, missing optional logo/URL)
  - Relative time helper for lastSyncedAt display (`scripts/relative-time.test.mjs`; just now / min / hr / yesterday / absolute fallback; absolute also exposed via title/aria-label). Display markup centralized in reusable `LastSyncedAtDisplay` component (#97).
- Minimal CI: `.github/workflows/unit-tests.yml` runs `npm ci` + `npm run test:unit` + `npm run typecheck` on pull requests and pushes to `main` (Node 20, pure checks, no secrets)

**Local verification (pure checks, no secrets or external services):**
- Unit tests: `npm run test:unit`
- Typecheck: `npm run typecheck`
- CI (`.github/workflows/unit-tests.yml`) runs both on every pull request and on pushes to `main`
- End-to-end verification: `node scripts/e2e-verify.mjs` (dry-run by default) or `node scripts/e2e-verify.mjs --real` (hits the live API; requires credentials). Optional `--with-refresh` also exercises `POST /api/events/$id/sync-from-eventbrite` (soft-fail) and soft-checks `lastSyncedAt` (present + recent; warnings only).

**Still optional / future:**
- Full cryptographic signature verification if Eventbrite ever documents a standard HMAC/header algorithm
- IP allow-list for the webhook endpoint
- More comprehensive automated e2e tests / CI integration

### Deployment & Secrets Checklist

Documentation-only checklist for going live (Phase 4 start; see `grok-plan.txt` and `scripts/e2e-outline.md`). Never commit real secrets.

**Required environment variables** (see `.env.example`):
- `EVENTBRITE_PRIVATE_TOKEN` — Eventbrite private API token
- `EVENTBRITE_ORGANIZATION_ID` — Organization ID (or `ORGANIZATION_ID` in some plan notes)
- `HUBSPOT_ACCESS_TOKEN` — HubSpot private app token
- `ADMIN_API_SECRET` — Long random string protecting admin API routes / cookie auth
- Optional: `RESEND_API_KEY` (and `RESEND_FROM_EMAIL`), `EVENTBRITE_WEBHOOK_SECRET`
- Firebase config (project ID, etc.) via Firebase App Hosting or local emulator / `.env.local`

**How to set them:**
- Local: copy `.env.example` → `.env.local` and fill values. Never commit `.env.local`.
- Production: set in Firebase App Hosting secrets / environment variables (or equivalent hosting platform). Prefer secret manager over plain env where available.

**Eventbrite webhook registration:**
- In Eventbrite UI (or via API `POST /v3/organizations/{org_id}/webhooks/`), register the endpoint `https://<your-domain>/api/webhooks/eventbrite`.
- Include the optional shared secret as query param `?secret=...` or ensure the `X-Webhook-Secret` header is sent (see webhook section above).

**Recommended steps before going live:**
1. Merge `main` → `live` (human).
2. Complete per-event Tax Settings in the Eventbrite UI for every event (no reliable public API; publish will otherwise fail with `EVENT_TAX_SETTINGS_MISSING`).
3. Verify HubSpot custom properties exist (`eventbrite_event_id`, etc.).
4. Test the full flow using `scripts/e2e-outline.md` or the runnable script `node scripts/e2e-verify.mjs --real` (create → publish → update → cancel).
5. Confirm webhook delivery and HubSpot sync in a staging or production-like environment.

**Known limitations:**
- **Dashboard is source of truth for create.** After manual edits + publish on Eventbrite, use the **Refresh from Eventbrite** button (on the events list or edit page) to pull back status, dates, name, description, image, and public URL. A successful Refresh stores `lastSyncedAt` and shows a short “Synced … ago” / absolute timestamp in the list and edit page (absolute also available via title/aria-label for a11y; shared via reusable `LastSyncedAtDisplay` component). The e2e verification script’s `--with-refresh` flag also soft-verifies that `lastSyncedAt` was set (present + recent). Tags and structured Online Event Page remain UI-only.
- **Temporary free-only mode** (configurable via env, as of 2026-12-29): Controlled by `FREE_ONLY_MODE` / `NEXT_PUBLIC_FREE_ONLY_MODE` (default `true`). When true, donation/paid options are hidden in create/edit forms and all ticket classes are forced free to reduce tax-settings interaction during testing. Set both vars to `false` (in `.env.local` or Firebase App Hosting env) and rebuild/redeploy to restore donation/paid paths. Tax Settings may still be required in the Eventbrite UI.
- Tax Settings must be completed in the Eventbrite UI (per event). The free-only change does not eliminate this requirement. Use the "Finalize Tax Settings on Eventbrite" button after a publish failure.
- Webhook signature verification is shared-secret only (no official HMAC documented by Eventbrite).
- **Category / subcategory / format**: Create and edit forms now load dynamic dropdowns from Eventbrite (`GET /api/eventbrite/lookups` → `/categories/` and `/formats/`). Values are sent as IDs on create/update. Free-text fallback remains if lookups fail.
- **Tags**: Stored locally only. Public Eventbrite API does not support writing discovery tags. Use the "Configure tags on Eventbrite ↗" or "Manage ↗" button (opens `https://www.eventbrite.com/manage/events/{id}/`) when an Eventbrite ID exists.
- **Online Event Page**: Structured modules are UI-only. The online venue URL is stored locally and appended to the description. Use "Edit Online Event Page on Eventbrite ↗" (same manage URL) when an ID exists.
- Remaining UI-only items after API create: Tax Settings, tags, full Online Event Page modules.

See also the existing webhook and Phase 3 notes above.
