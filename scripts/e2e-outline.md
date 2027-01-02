# End-to-End Verification Outline

Manual outline for the create → publish → update → cancel flow (and optional Refresh). Use together with `scripts/e2e-verify.mjs` (dry-run by default; `--real` for live API calls).

## Prerequisites
- Local or deployed app running with valid `.env` / secrets (`EVENTBRITE_API_KEY`, `EVENTBRITE_ORG_ID`, `ADMIN_API_SECRET`, etc.).
- Admin cookie auth obtained via `/login` (or Bearer token).
- Eventbrite account with ability to create/publish events (tax settings may need manual completion in Eventbrite UI).

## Core flow (API or UI)
1. **Create** — `POST /api/events` with a free event payload (name, start/end, description, etc.). Expect 201 + local event id.
2. **Publish** — `POST /api/events/:id/publish`. Expect success or tax-settings error with manage URL. If tax error, complete settings in Eventbrite UI then retry.
3. **Update** — `PUT /api/events/:id` with changed fields (e.g. name, description, dates). Expect 200.
4. **Cancel** — `POST /api/events/:id/cancel`. Expect status update to canceled (Eventbrite cancel attempted; local status updated even if remote fails).

Optional:
- **Refresh from Eventbrite** — `POST /api/events/:id/sync-from-eventbrite`. Maps status, dates, name, description, image, URL. Stores `lastSyncedAt`. List shows “Synced … ago”; edit page shows relative + absolute.
- Run `node scripts/e2e-verify.mjs --real --with-refresh` for automated soft checks.

## Accessibility / landmarks (optional verification)
- Skip-to-main-content link (sr-only until focused) present on list, create, edit, and login pages.
- `<header>` and `<main id="main-content">` landmarks via shared `PageLandmarks` component.
- `<footer>` landmark + Health check link via shared `PageFooter` on list, create, edit, and login.
- Status filter has associated `<label>`.
- ConfirmModal: role=dialog, aria-modal, Escape close, focus trap, focus management.
- ActionButton: loading labels (“Publishing…” / “Canceling…” / “Deleting…” / “Refreshing…”), spinner (respects prefers-reduced-motion), disabled + aria-disabled + aria-busy while loading.
- Login error uses Alert (role=alert, aria-live); submit uses ActionButton.

### ExternalLink pattern
External links that open in a new tab (Health check in footer, Finalize Tax Settings, View, Manage, Configure tags, Edit Online Event Page, etc.) use the reusable `ExternalLink` component:
- `target="_blank"` and `rel="noopener noreferrer"` are set consistently.
- `aria-label` (and matching `title`) ends with "(opens in a new tab)" so screen readers announce the new-tab behavior.
- Visible link text is unchanged.
- Verify in browser dev tools or accessibility tree: aria-label contains the new-tab phrase; visible text matches the original label; rel is preserved.

The aria-label / title construction is protected by pure-function unit tests (`scripts/external-link.test.mjs` covering `buildExternalLinkA11y` from `src/lib/a11y/external-link.ts`). Cases include string children (with ↗ strip + suffix), explicit aria-label (used as-is), non-string children, title default/override, and empty cases. Running `npm run test:unit` covers them; no runtime behavior change.

## Known limitations
- Temporary free-only mode (env `FREE_ONLY_MODE` / `NEXT_PUBLIC_FREE_ONLY_MODE`, default true) hides donation/paid options.
- Tax Settings, tags, and full Online Event Page modules remain Eventbrite UI-only after API create.
- Refresh does not overwrite tags or structured online modules.

See README Phase 3 section for current status and local verification commands.
