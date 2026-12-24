# Event Manager

Admin dashboard for managing Eventbrite events with HubSpot CRM sync and attendee notifications.

## Project Roles & Workflow

This repository is managed through a clear division of responsibilities between two AI agents:

### Claude — Senior Full-Stack Developer
- Implements features according to the prompts and architecture defined in `claude-instructions.txt`
- Writes and maintains application code (backend, frontend, integrations)
- Updates `claude-progress.txt` after each significant work session with:
  - What was completed
  - Files created or modified
  - Decisions made
  - Blockers or questions
  - Recommended next steps

### Grok — Project Manager
- Reviews `claude-progress.txt` regularly to track development status
- Updates and refines `claude-instructions.txt` when the plan needs adjustment
- Identifies and documents anything that requires **human involvement** in `grok-report.txt`
- Provides high-level guidance, prioritization, and course corrections

## Key Files

| File | Purpose |
|------|---------|
| `claude-instructions.txt` | Detailed architecture, implementation plan, and phased prompts for Claude |
| `claude-progress.txt` | Claude’s running development log |
| `grok-report.txt` | Items requiring human attention (credentials, decisions, testing, deployment, etc.) |
| `README.md` | This file – project overview and collaboration model |

## Current Status

The project is in early setup. Claude has been given the full architecture and phased implementation plan. Grok will monitor progress and escalate any human-required actions via `grok-report.txt`.
