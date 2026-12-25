# Event Manager

Admin dashboard for managing Eventbrite events with HubSpot CRM sync and attendee notifications.

## Project Roles & Workflow

This repository is managed through a clear division of responsibilities between two AI agents:

### Claude — Senior Full-Stack Developer (irishka2863 [claude.ai](grok.com))
- Implements features according to the focused prompt in `claude-instructions.txt`
- Writes and maintains application code (backend, frontend, integrations)
- Updates `claude-progress.txt` after each significant work session with:
  - What was completed
  - Files created or modified
  - Decisions made
  - Blockers or questions
  - Recommended next steps

### Grok — Project Manager (events122026 [grok.com](grok.com))
- Reviews `claude-progress.txt` regularly to track development status
- Maintains the full multi-phase roadmap in `grok-plan.txt`
- Updates `claude-instructions.txt` with the next focused prompt when a phase is complete
- Identifies and documents anything that requires **human involvement** in `grok-report.txt`
- Provides high-level guidance, prioritization, and course corrections

### Human in the Loop (irinamityugova [LinkedIn](https://www.linkedin.com/in/irina-mityugova))
- Reviews and merges pull requests, protects the `public` branch, resolves issues requiring human attention, and manages `.env` files, API keys, and repository secrets (never exposed to AI prompts).
- Configures and authorizes third-party developer accounts, webhooks, and OAuth permissions for Eventbrite, HubSpot, and notification providers.
- Pulls updates to a local environment to verify UI/UX usability, test live API syncs, and diagnose edge-case bugs.
- Monitors `grok-report.txt` to unblock agents on business logic decisions, architectural trade-offs, and deployment approvals.
- Manages hosting environments, database provisioning, and production rollouts.

## Key Files

| File | Purpose |
|------|---------|
| `grok-plan.txt` | Full multi-phase architecture and implementation roadmap (maintained by Grok) |
| `claude-instructions.txt` | Current focused prompt for Claude (one phase / one major piece at a time) |
| `claude-progress.txt` | Claude’s running development log |
| `grok-report.txt` | Items requiring human attention (credentials, decisions, testing, deployment, etc.) |
| `README.md` | This file – project overview and collaboration model |

## Current Status

- **Phase 1 (Architecture)**: Completed
- **Phase 2A (Backend Core + Eventbrite Service)**: Active – Claude has the focused prompt

Grok will monitor progress and escalate any human-required actions via `grok-report.txt`.
