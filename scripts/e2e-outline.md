# End-to-End Test Outline

Simple manual / scripted outline for the core create → publish → update → cancel flow.

This is **not** an automated test suite. It documents the expected API calls, auth, sample payloads, and verification steps for local or live testing.

## Prerequisites

- Local: `npm install`, `.env.local` with `ADMIN_API_SECRET` (or the documented default `dev-secret-change-me` for soft bypass in dev), Eventbrite org credentials, HubSpot token, Firebase.
- Auth: All event API routes require admin authorization.
  - Header: `Authorization: Bearer $ADMIN_API_SECRET`
  - Or cookie: `admin_auth=$ADMIN_API_SECRET` (set via `/login` form or login endpoint)
- Base URL examples:
  - Local: `http://localhost:3000`
  - Live (example): `https://events-manager--azur-bf829.us-east4.hosted.app`
- Known limitations:
  - **Tax Settings**: Eventbrite requires per-event Tax Settings to be completed in the UI before publish succeeds. Expect `EVENT_TAX_SETTINGS_MISSING` until done. Use the returned manage URL to finish in Eventbrite, then retry publish.
  - Webhook secret is optional (`EVENTBRITE_WEBHOOK_SECRET`). See README.
  - Image upload is optional (data URL).

## Flow

### 1. Create event

```bash
# Set your secret
export ADMIN_API_SECRET="your-secret-here"
export BASE="http://localhost:3000"   # or live URL

curl -X POST "$BASE/api/events" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_API_SECRET" \
  -d '{
    "title": "E2E Test Online Event",
    "description": "Test description from e2e outline",
    "start": "2027-06-15T18:00:00-07:00",
    "end": "2027-06-15T20:00:00-07:00",
    "timezone": "America/Phoenix",
    "currency": "USD",
    "capacity": 50,
    "online_event": true,
    "online_url": "https://zoom.us/j/example",
    "category_id": "103",
    "subcategory_id": "3001",
    "tags": ["test", "online"],
    "ticketClass": {
      "name": "General Admission",
      "type": "donation",
      "quantity_total": 100
    }
  }'
```

**Verify:**
- Response 201 with `event.id` (local), `eventbrite.id`, status `draft`.
- Event appears in local list (`GET /api/events`).
- Draft visible in Eventbrite dashboard (online flag, description containing join URL, ticket class, category if accepted by API).
- HubSpot contact sync is not triggered on create (only on webhook / attendee events).

Save the returned local `id` as `$EVENT_ID`.

### 2. Publish

```bash
curl -X POST "$BASE/api/events/$EVENT_ID/publish" \
  -H "Authorization: Bearer $ADMIN_API_SECRET"
```

**Verify:**
- Success: local status becomes `live`, Eventbrite status live.
- Or failure with `EVENT_TAX_SETTINGS_MISSING`: response includes actionable message + Eventbrite manage URL. Complete Tax Settings in Eventbrite UI, then retry.
- Ticket class exists (auto-ensured if missing).
- Optional UI: while the action is in progress, confirm the button label changes to “Publishing…”.

### 3. Update

```bash
curl -X PUT "$BASE/api/events/$EVENT_ID" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_API_SECRET" \
  -d '{
    "title": "E2E Test Online Event (Updated)",
    "description": "Updated description",
    "start": "2027-06-15T19:00:00-07:00",
    "end": "2027-06-15T21:00:00-07:00",
    "online_url": "https://zoom.us/j/updated",
    "tags": ["test", "updated"]
  }'
```

**Verify:**
- Local event updated.
- Eventbrite draft/live reflects title, times, description (including new join URL).
- Duration preserved if only start changes (per earlier form behavior).

### 4. Cancel

```bash
curl -X POST "$BASE/api/events/$EVENT_ID/cancel" \
  -H "Authorization: Bearer $ADMIN_API_SECRET"
```

**Verify:**
- Local status `canceled`.
- Eventbrite event canceled (or soft-fail logged if already canceled).
- Attendee notification email soft-fails gracefully if no attendees / Resend not configured.
- Optional UI: while the action is in progress, confirm the button label changes to “Canceling…”.

### 5. List / cleanup

```bash
curl "$BASE/api/events" -H "Authorization: Bearer $ADMIN_API_SECRET"
```

Optional: delete via `DELETE /api/events/$EVENT_ID` if implemented and desired.

Optional UI: while Delete is in progress (list or confirm modal), confirm the button label changes to “Deleting…”.

## Optional: Refresh from Eventbrite

After create/publish (and optionally after making changes directly in the Eventbrite UI), pull the latest data back into the local event:

```bash
curl -X POST "$BASE/api/events/$EVENT_ID/sync-from-eventbrite" \
  -H "Authorization: Bearer $ADMIN_API_SECRET"
```

**What it pulls:** status, dates, name, description, logo/image, and public URL.

**lastSyncedAt:** A successful call stores `lastSyncedAt`. The UI then shows “Synced … ago” under the status on the list page and “Last synced from Eventbrite: …” near the header on the edit page (shared via the reusable `LastSyncedAtDisplay` component).

**Known limitation:** Tags and structured Online Event Page remain UI-only (not written or read via this sync path).

Optional UI: while Refresh is in progress, confirm the button label changes to “Refreshing…”.

The runnable script supports this via the optional `--with-refresh` flag (default off). It calls the same endpoint after a successful create (and after publish, or after update if `--skip-publish`). Soft-fails are logged only and do not fail the overall run. On success it also does a soft follow-up GET and logs whether `lastSyncedAt` is present and recent (warning only if missing or stale).

See also the Refresh button on the events list and edit pages, and README known-limitations.

## Optional: ActionButton loading / a11y verification

The reusable `ActionButton` component (`src/components/ActionButton.tsx`) centralizes the loading pattern used by Publish / Cancel / Delete / Refresh (list, edit, and confirm modals). Optional manual checks while an action is in progress:

- Button label changes to the specific loading text: Publishing… / Canceling… / Deleting… / Refreshing…
- Subtle inline spinner appears while busy (Tailwind/SVG)
- Under `prefers-reduced-motion` the spinner freezes (remains visible, non-animated) via `motion-reduce:animate-none`
- Button is disabled + `aria-disabled="true"` + `aria-busy="true"` while loading
- Relative lastSyncedAt displays (“Synced … ago” / “Last synced from Eventbrite: …”) include a `title` and `aria-label` with the absolute timestamp for screen readers and hover (visible text unchanged). Shared via the reusable `LastSyncedAtDisplay` component (`src/components/LastSyncedAtDisplay.tsx`).

See #73 / #77 / #80 / #82 / #84 / #86 and README Phase 3 Hardening Status.

## Optional: ConfirmModal a11y verification

The reusable `ConfirmModal` (`src/components/ConfirmModal.tsx`) used for Cancel/Delete confirmations now has basic dialog accessibility (#102) plus a lightweight focus trap (#104):

- Escape key dismisses the modal (calls onCancel)
- `role="dialog"` + `aria-modal="true"`
- `aria-labelledby` / `aria-describedby` linking title and message
- On open, focus moves to the Cancel button; previous focus is restored on close
- Tab / Shift+Tab cycles focus only among focusable elements inside the dialog (Cancel button and confirm ActionButton); focus does not leave the modal

Visual appearance and ActionButton behavior are unchanged.

## Optional: Login page a11y verification

The `/login` page (`src/app/login/page.tsx`) error feedback and submit button now follow the same patterns as the rest of the dashboard (#106):

- Error uses the reusable `Alert` component (`role="alert"`, `aria-live="assertive"`, Escape to dismiss, never auto-hides)
- Submit button is an `ActionButton` (shows “Signing in..." + spinner while busy, disabled + `aria-busy`)
- On failure the secret input is focused (and marked `aria-invalid`) so keyboard / screen-reader users can retry immediately
- Form structure, label, autoFocus, password type, and auth flow are unchanged

## Optional: Login page landmarks

The `/login` page now matches the landmark pattern used on the events list, create, and edit pages (#111):

- Skip-to-main-content link (visually hidden until focused via `sr-only` + `focus:not-sr-only`) that targets `#main-content`
- `<header>` landmark around the page title (“Admin Login”)
- `<main id="main-content">` wrapping the form and the short explanatory note

Existing form label, Alert, ActionButton, focus-on-error, and aria-invalid behavior are unchanged. No visual or auth-flow changes.

## Optional: Events list page landmarks / filter labeling

The main events list page (`src/app/page.tsx`) includes basic landmark and labeling improvements (#107):

- Skip-to-main-content link (visually hidden until focused via `sr-only` + `focus:not-sr-only`) that targets `#main-content`
- `<header>` landmark wrapping the page title and header actions (Log out / Create New Event)
- `<main id="main-content">` wrapping the primary content (alerts, filter, table, ConfirmModal)
- Status filter control has an explicit associated `<label htmlFor="status-filter">Status:</label>` so screen readers announce it clearly

No visual or behavioral changes to filtering, actions, or existing components.

## Optional: Create and edit page landmarks

Create (`src/app/events/new/page.tsx`) and edit (`src/app/events/[id]/page.tsx`) pages include the same landmark pattern for consistency (#110):

- Skip-to-main-content link (visually hidden until focused) targeting `#main-content`
- `<header>` landmark wrapping the back link, page title, and (on edit) status / Eventbrite ID / last-synced / public view link
- `<main id="main-content">` wrapping alerts, the form, and (on edit) the ConfirmModal

Form fields already have visible associated labels. No changes to form layout, validation, or existing components.

The skip-to-main-content link, `<header>`, and `<main id="main-content">` landmarks on the list, create, edit, and login pages are now provided by the shared `PageLandmarks` component (`src/components/PageLandmarks.tsx`) for consistency (#114). Markup and behavior are unchanged.

The footer landmark and Health check link are now provided by the shared `PageFooter` component (`src/components/PageFooter.tsx`) on the events list, create (`/events/new`), edit (`/events/[id]`), and login (`/login`) pages for consistency (#116, #118). Exact visual styling and behavior are unchanged.

Optional verification (list, create, edit, and login):
- Confirm a `<footer>` landmark is present.
- Confirm the Health check link opens `/api/health` in a new tab and has `aria-label="Health check (opens in a new tab)"` so screen readers announce the external/new-tab behavior.

## Notes

- All timestamps must be ISO with offset; start < end is enforced.
- Online URL is appended to description HTML.
- Tags and category/subcategory are mapped where the Eventbrite API accepts them.
- No secrets are hard-coded above. Source them from environment.
- For full live testing, human must complete Eventbrite Tax Settings and confirm webhook delivery to HubSpot.
- Optional UI verification for action buttons: while Publish / Cancel / Delete / Refresh is in progress, the button label should change to the specific loading text (Publishing… / Canceling… / Deleting… / Refreshing…), the button sets `aria-busy="true"` so screen readers can announce the busy state, and the button is disabled (native disabled + aria-disabled) while busy. See #73 / #77 / #80.

Reference: Phase 3 hardening plan, issue #29 (webhook docs), issue #30, issue #63 (Refresh route), issue #67 (lastSyncedAt), issue #73 (consistent loading text), issue #77 (aria-busy).

## Runnable verification script

A lightweight Node script is available at `scripts/e2e-verify.mjs`.

```bash
# Dry-run (default) — logs planned steps, makes no API calls
node scripts/e2e-verify.mjs

# Real calls against a running local or live server
# (requires ADMIN_API_SECRET in the environment)
export ADMIN_API_SECRET="your-secret"
export BASE_URL="http://localhost:3000"   # or live URL
node scripts/e2e-verify.mjs --real

# Skip the publish step (useful when you know tax settings are not yet complete)
node scripts/e2e-verify.mjs --real --skip-publish

# Also exercise Refresh from Eventbrite (soft-fail; after create/publish or after update if --skip-publish)
node scripts/e2e-verify.mjs --real --with-refresh
```

The script:
- Checks required/optional env vars and warns if missing.
- Performs create → optional publish → update → cancel → list against the local API routes.
- With `--with-refresh` (default off): additionally calls `POST /api/events/$EVENT_ID/sync-from-eventbrite` after create (and after publish, or after update if `--skip-publish`). Logs success or soft-fail warning; does not fail the overall run. On success also soft-verifies `lastSyncedAt` via GET (present and recent; warning only).
- Logs each step with clear success / warning / error markers.
- Never commits or hard-codes secrets.
- Expects the known tax-settings limitation on publish (see above).

Note: Refresh from Eventbrite can also be tested manually after create/publish; see the optional section above.

Keep the server running (`npm run dev` or deployed) before using `--real`.
