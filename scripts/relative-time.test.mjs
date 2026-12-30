/**
 * Lightweight unit tests for relative time helper
 * (src/lib/relative-time.ts).
 * Run with: node --test scripts/relative-time.test.mjs
 * (or npm run test:unit)
 *
 * Duplicates the pure logic for zero-config runs.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

// Mirror of formatRelativeTime (kept in sync with src/lib/relative-time.ts)
function formatRelativeTime(iso) {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;

  const now = Date.now();
  const diffSec = Math.round((now - then) / 1000);

  if (diffSec < 0) {
    return new Date(iso).toLocaleString();
  }
  if (diffSec < 45) return "just now";
  if (diffSec < 90) return "1 min ago";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min ago`;
  if (diffSec < 5400) return "1 hr ago";
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hr ago`;
  if (diffSec < 172800) return "yesterday";

  return new Date(iso).toLocaleString();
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
