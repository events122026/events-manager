/**
 * Lightweight unit tests for relative time helpers
 * (src/lib/relative-time.ts).
 * Run with: node --test scripts/relative-time.test.mjs
 * (or npm run test:unit)
 *
 * Duplicates the pure logic for zero-config runs.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

// Mirror of formatRelativeTime / formatAbsoluteTime (kept in sync with src/lib/relative-time.ts)
function formatAbsoluteTime(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString();
}

function formatRelativeTime(iso) {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;

  const now = Date.now();
  const diffSec = Math.round((now - then) / 1000);

  if (diffSec < 0) {
    return formatAbsoluteTime(iso);
  }
  if (diffSec < 45) return "just now";
  if (diffSec < 90) return "1 min ago";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min ago`;
  if (diffSec < 5400) return "1 hr ago";
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hr ago`;
  if (diffSec < 172800) return "yesterday";

  return formatAbsoluteTime(iso);
}

describe("formatRelativeTime", () => {
  test("null / undefined / invalid", () => {
    assert.equal(formatRelativeTime(null), null);
    assert.equal(formatRelativeTime(undefined), null);
    assert.equal(formatRelativeTime(""), null);
    assert.equal(formatRelativeTime("not-a-date"), null);
  });

  test("just now", () => {
    const iso = new Date(Date.now() - 10 * 1000).toISOString();
    assert.equal(formatRelativeTime(iso), "just now");
  });

  test("minutes ago", () => {
    const iso = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    assert.equal(formatRelativeTime(iso), "5 min ago");
  });

  test("hours ago", () => {
    const iso = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
    assert.equal(formatRelativeTime(iso), "3 hr ago");
  });

  test("yesterday", () => {
    const iso = new Date(Date.now() - 30 * 3600 * 1000).toISOString();
    assert.equal(formatRelativeTime(iso), "yesterday");
  });

  test("older falls back to absolute (contains a digit or slash/comma)", () => {
    const iso = new Date(Date.now() - 10 * 86400 * 1000).toISOString();
    const result = formatRelativeTime(iso);
    assert.ok(result && result !== "yesterday" && /[0-9]/.test(result));
  });
});

describe("formatAbsoluteTime", () => {
  test("null / undefined / invalid", () => {
    assert.equal(formatAbsoluteTime(null), null);
    assert.equal(formatAbsoluteTime(undefined), null);
    assert.equal(formatAbsoluteTime(""), null);
    assert.equal(formatAbsoluteTime("not-a-date"), null);
  });

  test("valid ISO returns locale string containing digits", () => {
    const iso = "2026-12-31T17:11:00.000Z";
    const result = formatAbsoluteTime(iso);
    assert.ok(result && /[0-9]/.test(result));
    assert.ok(result.length > 5);
  });

  test("future date (edge)", () => {
    const iso = new Date(Date.now() + 86400 * 1000).toISOString();
    const result = formatAbsoluteTime(iso);
    assert.ok(result && /[0-9]/.test(result));
  });

  test("very old date (edge)", () => {
    const iso = "2000-01-01T00:00:00.000Z";
    const result = formatAbsoluteTime(iso);
    assert.ok(result && /2000|1\/1|01\/01/.test(result) || /[0-9]/.test(result));
  });
});
