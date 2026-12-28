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

### Phase 3 Hardening Status (as of 2026-12-28)

**Done on main:**
- Proper `escapeHtml` in email notifications (`src/lib/email/notifications.ts`)
- Minimal admin login form + logout (`/login`, cookie/Bearer auth gate)
- Optional webhook shared-secret check (above)
- Retry/backoff for HubSpot contact upserts and email sends
- Start < end date validation on create/edit
- Basic end-to-end outline: see `scripts/e2e-outline.md`

**Still optional / future:**
- Full cryptographic signature verification if Eventbrite ever documents a standard HMAC/header algorithm
- IP allow-list for the webhook endpoint
- More comprehensive automated e2e tests

No functional code changes were required for this documentation update.
