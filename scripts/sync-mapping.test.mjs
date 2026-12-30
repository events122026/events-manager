/**
 * Lightweight unit tests for Eventbrite → local mapping
 * (src/lib/eventbrite/mapping.ts).
 * Run with: node --test scripts/sync-mapping.test.mjs
 * (or npm run test:unit)
 *
 * Uses Node built-in node:test / node:assert. No new dependencies.
 * Duplicates the pure logic for zero-config runs (same approach as
 * other scripts/*.test.mjs). Source of truth is the exported functions
 * in src/lib/eventbrite/mapping.ts.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

// Mirror of the pure logic (kept in sync with mapping.ts)
function mapStatus(ebStatus) {
  const s = (ebStatus || "").toLowerCase();
  if (s === "live" || s === "started" || s === "ended" || s === "completed") return "live";
  if (s === "canceled" || s === "cancelled") return "canceled";
  if (s === "draft") return "draft";
  return s ? "live" : "draft";
}

function mapEventFromEventbrite(eb, local) {
  const status = mapStatus(eb.status);
  const title = eb.name?.text || eb.name?.html || local.title;
  const description = eb.description?.text || eb.description?.html || local.description;
  const start = eb.start?.utc || eb.start?.local || local.start;
  const end = eb.end?.utc || eb.end?.local || local.end;
  const timezone = eb.start?.timezone || local.timezone;

  const logoId = eb.logo_id ?? eb.logo?.id ?? local.eventbriteImageId;
  const imageUrl = eb.logo?.url || eb.logo?.original?.url || local.imageUrl;
  const eventbriteUrl = eb.url || local.eventbriteUrl;

  return {
    status,
    title,
    description,
    start,
    end,
    timezone,
    eventbriteImageId: logoId,
    imageUrl,
    eventbriteUrl,
  };
}

describe("mapStatus", () => {
  test("maps live / started / ended / completed to live", () => {
    assert.equal(mapStatus("live"), "live");
    assert.equal(mapStatus("LIVE"), "live");
    assert.equal(mapStatus("started"), "live");
    assert.equal(mapStatus("ended"), "live");
    assert.equal(mapStatus("completed"), "live");
  });

  test("maps canceled and cancelled variants to canceled", () => {
    assert.equal(mapStatus("canceled"), "canceled");
    assert.equal(mapStatus("cancelled"), "canceled");
    assert.equal(mapStatus("CANCELED"), "canceled");
  });

  test("maps draft to draft", () => {
    assert.equal(mapStatus("draft"), "draft");
    assert.equal(mapStatus("Draft"), "draft");
  });

  test("empty / nullish → draft; unknown non-empty → live", () => {
    assert.equal(mapStatus(""), "draft");
    assert.equal(mapStatus(null), "draft");
    assert.equal(mapStatus(undefined), "draft");
    assert.equal(mapStatus("unknown"), "live");
    assert.equal(mapStatus("published"), "live");
  });
});

describe("mapEventFromEventbrite", () => {
  const baseLocal = {
    title: "Local Title",
    description: "Local desc",
    start: "2026-01-01T00:00:00Z",
    end: "2026-01-01T02:00:00Z",
    timezone: "UTC",
    eventbriteImageId: "local-logo",
    imageUrl: "https://local.example/img.png",
    eventbriteUrl: "https://local.example/event",
  };

  test("prefers Eventbrite fields when present", () => {
    const eb = {
      status: "live",
      name: { text: "EB Title", html: "<p>EB Title</p>" },
      description: { text: "EB desc", html: "<p>EB desc</p>" },
      start: { utc: "2026-06-15T18:00:00Z", local: "2026-06-15T14:00:00", timezone: "America/New_York" },
      end: { utc: "2026-06-15T21:00:00Z", local: "2026-06-15T17:00:00", timezone: "America/New_York" },
      url: "https://www.eventbrite.com/e/123",
      logo_id: "eb-logo-id",
      logo: { id: "eb-logo-id", url: "https://cdn.eventbrite.com/logo.png", original: { url: "https://cdn.eventbrite.com/original.png" } },
    };

    const result = mapEventFromEventbrite(eb, baseLocal);
    assert.equal(result.status, "live");
    assert.equal(result.title, "EB Title");
    assert.equal(result.description, "EB desc");
    assert.equal(result.start, "2026-06-15T18:00:00Z");
    assert.equal(result.end, "2026-06-15T21:00:00Z");
    assert.equal(result.timezone, "America/New_York");
    assert.equal(result.eventbriteImageId, "eb-logo-id");
    assert.equal(result.imageUrl, "https://cdn.eventbrite.com/logo.png");
    assert.equal(result.eventbriteUrl, "https://www.eventbrite.com/e/123");
  });

  test("falls back to local values when Eventbrite fields are missing", () => {
    const eb = {
      status: "draft",
      name: {},
      start: {},
      end: {},
      // no description, no logo, no url
    };

    const result = mapEventFromEventbrite(eb, baseLocal);
    assert.equal(result.status, "draft");
    assert.equal(result.title, "Local Title");
    assert.equal(result.description, "Local desc");
    assert.equal(result.start, "2026-01-01T00:00:00Z");
    assert.equal(result.end, "2026-01-01T02:00:00Z");
    assert.equal(result.timezone, "UTC");
    assert.equal(result.eventbriteImageId, "local-logo");
    assert.equal(result.imageUrl, "https://local.example/img.png");
    assert.equal(result.eventbriteUrl, "https://local.example/event");
  });

  test("missing optional logo/URL fields do not throw and leave undefined when both missing", () => {
    const eb = {
      status: "canceled",
      name: { text: "X" },
      start: { utc: "2026-01-01T00:00:00Z" },
      end: { utc: "2026-01-01T01:00:00Z" },
    };
    const minimalLocal = { title: "T", start: "s", end: "e" };

    assert.doesNotThrow(() => mapEventFromEventbrite(eb, minimalLocal));
    const result = mapEventFromEventbrite(eb, minimalLocal);
    assert.equal(result.status, "canceled");
    assert.equal(result.title, "X");
    assert.equal(result.eventbriteImageId, undefined);
    assert.equal(result.imageUrl, undefined);
    assert.equal(result.eventbriteUrl, undefined);
    assert.equal(result.description, undefined);
  });

  test("prefers utc over local for start/end", () => {
    const eb = {
      status: "live",
      name: { text: "T" },
      start: { utc: "UTC-START", local: "LOCAL-START", timezone: "TZ" },
      end: { utc: "UTC-END", local: "LOCAL-END" },
    };
    const result = mapEventFromEventbrite(eb, baseLocal);
    assert.equal(result.start, "UTC-START");
    assert.equal(result.end, "UTC-END");
  });

  test("uses local when utc missing", () => {
    const eb = {
      status: "live",
      name: { text: "T" },
      start: { local: "LOCAL-ONLY" },
      end: { local: "LOCAL-END-ONLY" },
    };
    const result = mapEventFromEventbrite(eb, baseLocal);
    assert.equal(result.start, "LOCAL-ONLY");
    assert.equal(result.end, "LOCAL-END-ONLY");
  });
});
