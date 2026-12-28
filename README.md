# Event Manager

Admin dashboard for managing Eventbrite events with HubSpot CRM sync and attendee notifications.

## Project Roles & Workflow

This repository is managed through a clear division of responsibilities between two AI agents and a human:

### Claude — Senior Full-Stack Developer (irishka2863 [claude.ai](grok.com))
- Implements features according to the focused prompt in `claude-instructions.txt`
- Writes and maintains application code (backend, frontend, integrations)
- Creates a pull request of 'claude' branch into 'main' branch with:
  - What was completed
  - Files created or modified
  - Decisions made
  - Blockers or questions
  - Recommended next steps

### Grok — Project Manager (events122026 [grok.com](grok.com))
- Reviews pull requests regularly to track development status
- Maintains the full multi-phase roadmap in `grok-plan.txt`
- Updates `claude-instructions.txt` with the next focused prompt
- Identifies and documents anything that requires development and **human involvement** in Issues
- Provides high-level guidance, prioritization, and course corrections

### Human in the Loop (irinamityugova [LinkedIn](https://www.linkedin.com/in/irina-mityugova))
- Reviews and updates multi-agent framework, protects the `live` branch and deployments, resolves issues requiring human attention, and manages `.env` files, API keys, and repository secrets (never exposed to AI prompts).
- Configures and authorizes third-party developer accounts, webhooks, and OAuth permissions for Eventbrite, HubSpot, and notification providers.
- Pulls updates to a local environment to verify UI/UX usability, test live API syncs, and diagnose edge-case bugs.
- Monitors "help wanted" and "human" Issues to unblock agents on business logic decisions, architectural trade-offs, and deployment approvals.
- Manages hosting environments, database provisioning, and production rollouts.

## Key Files

| File | Purpose |
|------|---------|
| `grok-plan.txt` | Full multi-phase architecture and implementation roadmap (maintained by Grok) |
| `claude-instructions.txt` | Current focused prompt for Claude (one phase / one major piece at a time) |
| `README.md` | This file – project overview and collaboration model |

## End-to-End Flow Outline (manual / scripted)

Typical happy path for local verification (after `npm install` and `.env.local` configured):

1. **Login** – POST `/api/auth/login` with admin secret; receive cookie or use Bearer.
2. **Create** – POST `/api/events` with title, start/end (ISO with offset), timezone. Validation requires start < end. Optional imageData (data URL) uploads to Eventbrite logo.
3. **Publish** – POST `/api/events/:id/publish` – promotes draft to live on Eventbrite.
4. **Update** – PUT `/api/events/:id` with new start/end. Triggers attendee notification emails (Resend or console fallback, soft-fail).
5. **Cancel / Delete** – DELETE `/api/events/:id` or POST `.../cancel` – cancels on Eventbrite (if possible), marks local, notifies attendees.

Webhooks: Eventbrite POSTs to `/api/webhooks/eventbrite`. Optional shared secret via `EVENTBRITE_WEBHOOK_SECRET` + `?secret=` or `X-Webhook-Secret` header. Processes order.* / attendee.* → HubSpot contact upsert (with retry).

## Hardening notes (Phase 3)

- HTML escaping in notification emails fixed.
- Optional webhook shared-secret check.
- Simple retry/backoff on HubSpot upserts and email sends.
- Date ordering validation on event create.

See `claude-instructions.txt` for current phase details.
