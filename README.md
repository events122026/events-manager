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
| `src/app/api/events/` | Event CRUD, publish, cancel, sync-from-eventbrite |
| `src/lib/eventbrite/service.ts` | Eventbrite API client (create, update, publish, media upload, lookups) |
| `src/lib/notifications.ts` | Attendee email notifications (Resend or console) |
| `src/components/` | Shared UI: Alert, ActionButton, ConfirmModal, PageLandmarks, PageFooter, LastSyncedAtDisplay, ExternalLink |
| `scripts/e2e-verify.mjs` | Lightweight end-to-end verification script (dry-run by default) |
| `scripts/e2e-outline.md` | Manual verification outline |

### Phase 3 Hardening Status (as of 2027-01-02)

- Events list page (`src/app/page.tsx`) has a skip-to-main-content link (visually hidden until focused), a `<header>` landmark for the title/actions, and a `<main id="main-content">` wrapping the primary content. The status filter has an explicit associated `<label htmlFor="status-filter">` (#107). Create (`src/app/events/new/page.tsx`) and edit (`src/app/events/[id]/page.tsx`) pages now match the same pattern: skip link, `<header>` for back-link/title/status, and `<main id="main-content">` wrapping alerts/form/ConfirmModal (#110). The skip-to-main + header + main landmarks pattern is now extracted into a reusable `PageLandmarks` component (`src/components/PageLandmarks.tsx`) used by the list, create, edit, and login pages for consistency (#114). The footer landmark / health-check link is now provided by the shared `PageFooter` component (`src/components/PageFooter.tsx`) on the list, create, edit, and login pages for consistency (#116, #118). External links that open in a new tab (Health check, Eventbrite View/Manage/Tax) now use a reusable `ExternalLink` component that consistently sets `target="_blank"`, `rel="noopener noreferrer"`, and an `aria-label` / `title` ending in "(opens in a new tab)" (#126). The pure aria-label construction logic is extracted to `src/lib/a11y/external-link.ts` and covered by lightweight unit tests (`scripts/external-link.test.mjs`, included in `npm run test:unit`) (#129).
- Optional webhook shared-secret check (above)
- Retry/backoff for HubSpot contact upserts and email sends
- Start < end date validation on create/edit
- Unit tests covered by `npm run test:unit` (also run in CI with typecheck): `scripts/ticket-payload.test.mjs` (free-only ticket payload), `scripts/retry.test.mjs` (withRetry), `scripts/escape-html.test.mjs`, `scripts/sync-mapping.test.mjs` (mapStatus / mapEventFromEventbrite), `scripts/external-link.test.mjs` (buildExternalLinkA11y; see ExternalLink pattern note in `scripts/e2e-outline.md`), `scripts/relative-time.test.mjs` (formatRelativeTime / formatAbsoluteTime), `scripts/eventbrite-urls.test.mjs` (buildEventbriteManageUrl). No behavior change.

See `scripts/e2e-outline.md` for optional manual a11y verification notes.

## Local verification

```bash
npm ci
npm run test:unit
npm run typecheck
node scripts/e2e-verify.mjs          # dry-run
node scripts/e2e-verify.mjs --real --with-refresh   # optional real flow
```

## Deployment & Secrets Checklist

Required environment variables (see `.env.example`):

- `EVENTBRITE_API_KEY` — Eventbrite private token
- `EVENTBRITE_ORG_ID` — Organization ID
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
