/**
 * Lightweight unit tests for Eventbrite manage URL helper.
 * Run with: node --test scripts/eventbrite-urls.test.mjs
 * (or npm run test:unit)
 *
 * Uses Node built-in node:test / node:assert. No new dependencies.
 * Duplicates the pure logic for zero-config runs. Source of truth is
 * the exported buildEventbriteManageUrl in src/lib/eventbrite/urls.ts.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

// Mirror of the pure logic (kept in sync with urls.ts)
function buildEventbriteManageUrl(eventbriteId) {
  if (!eventbriteId || typeof eventbriteId !== "string") return null;
  const trimmed = eventbriteId.trim();
  if (!trimmed) return null;
  return `https://www.eventbrite.com/manage/events/${trimmed}/`;
}

describe("buildEventbriteManageUrl", () => {
  test("valid ID returns standard manage URL", () => {
    assert.equal(
      buildEventbriteManageUrl("123456789"),
      "https://www.eventbrite.com/manage/events/123456789/"
    );
  });

  test("trims whitespace", () => {
    assert.equal(
      buildEventbriteManageUrl("  987654321  "),
      "https://www.eventbrite.com/manage/events/987654321/"
    );
  });

  test("empty string returns null", () => {
    assert.equal(buildEventbriteManageUrl(""), null);
  });

  test("whitespace-only returns null", () => {
    assert.equal(buildEventbriteManageUrl("   "), null);
  });

  test("null or undefined returns null", () => {
    assert.equal(buildEventbriteManageUrl(null), null);
    assert.equal(buildEventbriteManageUrl(undefined), null);
  });

  test("non-string returns null", () => {
    assert.equal(buildEventbriteManageUrl(123), null);
  });
});
