#!/usr/bin/env node
/**
 * Lightweight e2e verification script for the create → (optional) publish → update → cancel flow.
 *
 * Usage:
 *   node scripts/e2e-verify.mjs                  # dry-run (default) — logs planned steps, no API calls
 *   node scripts/e2e-verify.mjs --real           # real calls against BASE_URL (requires ADMIN_API_SECRET)
 *   node scripts/e2e-verify.mjs --real --skip-publish  # skip the publish step
 *   node scripts/e2e-verify.mjs --real --with-refresh  # also call sync-from-eventbrite after create/publish/update
 *
 * Required for --real:
 *   ADMIN_API_SECRET   (Bearer token for admin routes)
 *   BASE_URL           (optional, defaults to http://localhost:3000)
 *
 * Optional (logged only; not required for the API sequence):
 *   EVENTBRITE_PRIVATE_TOKEN, EVENTBRITE_ORGANIZATION_ID, etc.
 *
 * Never commit real secrets. Source them from the environment or .env.local.
 * See scripts/e2e-outline.md for the full manual outline and expected payloads.
 * Note: --with-refresh (default off) calls POST /api/events/$EVENT_ID/sync-from-eventbrite after create (and after publish, or after update if --skip-publish). Soft-fails are logged only.
 * On success it also does a soft follow-up GET and logs whether lastSyncedAt is present and recent (warning only).
 */

import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: {
    real: { type: "boolean", default: false },
    "skip-publish": { type: "boolean", default: false },
    "with-refresh": { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
  strict: false,
});

if (args.help) {
  console.log(`
Usage: node scripts/e2e-verify.mjs [options]

Options:
  --real           Perform real API calls (default is dry-run)
  --skip-publish   Skip the publish step even in --real mode
  --with-refresh   After create (and publish, or update if --skip-publish), call POST /api/events/$EVENT_ID/sync-from-eventbrite (soft-fail). On success, soft-verify lastSyncedAt via GET.
  --help, -h       Show this help

Environment:
  ADMIN_API_SECRET  Required for --real
  BASE_URL          Optional (default: http://localhost:3000)
`);
  process.exit(0);
}

const isReal = !!args.real;
const skipPublish = !!args["skip-publish"];
const withRefresh = !!args["with-refresh"];
const baseUrl = process.env.BASE_URL || "http://localhost:3000";
const adminSecret = process.env.ADMIN_API_SECRET;

function log(step, message, level = "info") {
  const prefix = level === "ok" ? "✓" : level === "warn" ? "⚠" : level === "err" ? "✗" : "•";
  console.log(`${prefix} [${step}] ${message}`);
}

function checkEnv() {
  const required = ["ADMIN_API_SECRET"];
  const optional = [
    "EVENTBRITE_PRIVATE_TOKEN",
    "EVENTBRITE_ORGANIZATION_ID",
    "HUBSPOT_ACCESS_TOKEN",
    "RESEND_API_KEY",
  ];

  let ok = true;
  for (const key of required) {
    if (!process.env[key]) {
      log("env", `Missing required env: ${key}`, "warn");
      ok = false;
    } else {
      log("env", `${key} is set`, "ok");
    }
  }
  for (const key of optional) {
    if (process.env[key]) {
      log("env", `${key} is set`, "ok");
    } else {
      log("env", `${key} not set (optional for this script)`, "info");
    }
  }
  return ok;
}

async function api(method, path, body) {
  const url = `${baseUrl}${path}`;
  const headers = {
    Authorization: `Bearer ${adminSecret}`,
  };
  if (body) {
    headers["Content-Type"] = "application/json";
  }
  log("http", `${method} ${url}`);
  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data;
  try {
    data = await res.json();
  } catch {
    data = { raw: await res.text().catch(() => "") };
  }
  return { status: res.status, data };
}

async function maybeRefresh(eventId, afterStep) {
  if (!withRefresh || !eventId || eventId === "DRY_RUN_ID") return;
  log("refresh", `Calling sync-from-eventbrite (after ${afterStep})`);
  if (isReal) {
    try {
      const { status, data } = await api("POST", `/api/events/${eventId}/sync-from-eventbrite`);
      if (status === 200 && data.ok !== false) {
        log("refresh", `Success: synced (status=${data.event?.status || "n/a"}, lastSyncedAt=${data.event?.lastSyncedAt || "n/a"})`, "ok");
        // Soft-verify lastSyncedAt persisted and is recent via follow-up GET
        try {
          const { status: getStatus, data: getData } = await api("GET", `/api/events/${eventId}`);
          const lastSynced = getData?.event?.lastSyncedAt;
          if (getStatus === 200 && lastSynced) {
            const syncedTime = new Date(lastSynced).getTime();
            const ageMs = Date.now() - syncedTime;
            if (Number.isFinite(syncedTime) && ageMs >= 0 && ageMs < 2 * 60 * 1000) {
              log("refresh", `Verified lastSyncedAt present and recent (${lastSynced})`, "ok");
            } else {
              log("refresh", `Warning: lastSyncedAt present but not recent (${lastSynced}, age ~${Math.round(ageMs / 1000)}s)`, "warn");
            }
          } else {
            log("refresh", `Warning: lastSyncedAt missing or GET failed (status=${getStatus})`, "warn");
          }
        } catch (verifyErr) {
          log("refresh", `Warning: failed to verify lastSyncedAt: ${verifyErr.message || verifyErr}`, "warn");
        }
      } else {
        log("refresh", `Soft-fail (${status}): ${JSON.stringify(data)}`, "warn");
      }
    } catch (err) {
      log("refresh", `Soft-fail (exception): ${err.message || err}`, "warn");
    }
  } else {
    log("refresh", "Would POST /api/events/$EVENT_ID/sync-from-eventbrite (and optionally verify lastSyncedAt)", "info");
  }
}

async function main() {
  console.log(`\n=== e2e-verify (${isReal ? "REAL" : "DRY-RUN"}) ===`);
  console.log(`Base URL: ${baseUrl}`);
  console.log(`Skip publish: ${skipPublish}`);
  console.log(`With refresh: ${withRefresh}\n`);

  const envOk = checkEnv();
  if (isReal && !envOk) {
    log("setup", "Cannot run --real without ADMIN_API_SECRET. Exiting.", "err");
    process.exit(1);
  }
  if (!isReal) {
    log("setup", "Dry-run mode: no API calls will be made. Use --real to execute.", "info");
  }

  // Sample payload (mirrors scripts/e2e-outline.md)
  const createPayload = {
    title: "E2E Verify Script Event",
    description: "Created by scripts/e2e-verify.mjs",
    start: "2027-07-01T18:00:00-07:00",
    end: "2027-07-01T20:00:00-07:00",
    timezone: "America/Phoenix",
    currency: "USD",
    capacity: 25,
    online_event: true,
    online_url: "https://zoom.us/j/e2e-verify",
    category_id: "103",
    subcategory_id: "3001",
    tags: ["e2e", "verify"],
    ticketClass: {
      name: "General Admission",
      type: "donation",
      quantity_total: 50,
    },
  };

  let eventId = null;

  // 1. Create
  log("1-create", "Create draft event");
  if (isReal) {
    const { status, data } = await api("POST", "/api/events", createPayload);
    if (status === 201 && data.event?.id) {
      eventId = data.event.id;
      log("1-create", `Success: local id=${eventId}, eventbrite.id=${data.eventbrite?.id || "n/a"}, status=${data.event.status}`, "ok");
    } else {
      log("1-create", `Failed (${status}): ${JSON.stringify(data)}`, "err");
      process.exit(1);
    }
  } else {
    log("1-create", "Would POST /api/events with sample payload (see outline)", "info");
    eventId = "DRY_RUN_ID";
  }

  // 2. Publish (optional)
  if (!skipPublish) {
    log("2-publish", "Publish event (expect success or EVENT_TAX_SETTINGS_MISSING)");
    if (isReal && eventId) {
      const { status, data } = await api("POST", `/api/events/${eventId}/publish`);
      if (status === 200 && data.event?.status === "live") {
        log("2-publish", "Success: event is live", "ok");
      } else if (data.error === "EVENT_TAX_SETTINGS_MISSING" || (data.message && data.message.includes("Tax"))) {
        log("2-publish", `Expected tax settings error: ${data.message || data.error}. Use manage URL if provided.`, "warn");
        if (data.manageUrl || data.eventbriteManageUrl) {
          log("2-publish", `Manage URL: ${data.manageUrl || data.eventbriteManageUrl}`, "info");
        }
      } else {
        log("2-publish", `Result (${status}): ${JSON.stringify(data)}`, "warn");
      }
    } else {
      log("2-publish", "Would POST /api/events/$EVENT_ID/publish", "info");
    }
    // Refresh after publish (or after create if we reach here in dry-run)
    await maybeRefresh(eventId, "publish");
  } else {
    log("2-publish", "Skipped (--skip-publish)", "info");
  }

  // 3. Update
  log("3-update", "Update title / description / times");
  const updatePayload = {
    title: "E2E Verify Script Event (Updated)",
    description: "Updated by scripts/e2e-verify.mjs",
    start: "2027-07-01T19:00:00-07:00",
    end: "2027-07-01T21:00:00-07:00",
    online_url: "https://zoom.us/j/e2e-updated",
    tags: ["e2e", "updated"],
  };
  if (isReal && eventId && eventId !== "DRY_RUN_ID") {
    const { status, data } = await api("PUT", `/api/events/${eventId}`, updatePayload);
    if (status === 200) {
      log("3-update", "Success: event updated", "ok");
    } else {
      log("3-update", `Failed (${status}): ${JSON.stringify(data)}`, "err");
    }
  } else {
    log("3-update", "Would PUT /api/events/$EVENT_ID with update payload", "info");
  }

  // If --skip-publish, do refresh after update instead
  if (skipPublish) {
    await maybeRefresh(eventId, "update");
  }

  // 4. Cancel
  log("4-cancel", "Cancel event");
  if (isReal && eventId && eventId !== "DRY_RUN_ID") {
    const { status, data } = await api("POST", `/api/events/${eventId}/cancel`);
    if (status === 200) {
      log("4-cancel", "Success: event canceled", "ok");
    } else {
      log("4-cancel", `Result (${status}): ${JSON.stringify(data)}`, "warn");
    }
  } else {
    log("4-cancel", "Would POST /api/events/$EVENT_ID/cancel", "info");
  }

  // 5. List (optional verification)
  log("5-list", "List events (optional verification)");
  if (isReal) {
    const { status, data } = await api("GET", "/api/events");
    if (status === 200 && Array.isArray(data.events)) {
      const found = data.events.find((e) => e.id === eventId);
      log("5-list", `Listed ${data.events.length} events. Target ${found ? "found" : "not found"} (status=${found?.status || "n/a"})`, "ok");
    } else {
      log("5-list", `Failed (${status})`, "warn");
    }
  } else {
    log("5-list", "Would GET /api/events", "info");
  }

  console.log("\n=== Done ===");
  if (!isReal) {
    console.log("This was a dry-run. Re-run with --real (and ADMIN_API_SECRET set) to hit the API.");
  }
  console.log("See scripts/e2e-outline.md for the full manual outline and tax/webhook notes.\n");
}

main().catch((err) => {
  console.error("Unexpected error:", err);
  process.exit(1);
});
