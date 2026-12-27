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