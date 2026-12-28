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
| `.github/workflows/auto-issue.yml` | On push that changes either task file → creates a GitHub Issue from `title` / `body` / `labels` |

**Project Manager rule:** Prefer editing the task JSON files over creating Issues manually or editing `claude-instructions.txt`. The workflow turns task-file updates into labeled Issues.

## Key Files

| File | Purpose |
|------|---------|
| `grok-plan.txt` | Full multi-phase architecture and implementation roadmap (maintained by Grok) |
| `claude-instructions.txt` | Legacy focused prompt (kept for reference; prefer `.github/tasks/claude-task.json`) |
| `README.md` | This file – project overview and collaboration model |
| `.github/tasks/*.json` | Active task assignment (source of truth for next work) |
