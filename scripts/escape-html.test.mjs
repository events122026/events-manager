/**
 * Lightweight unit tests for escapeHtml (src/lib/email/notifications.ts).
 * Run with: node --test scripts/escape-html.test.mjs
 * (or npm run test:unit)
 *
 * Uses Node built-in node:test / node:assert. No new dependencies.
 * Duplicates the pure logic for zero-config runs (same approach as
 * ticket-payload.test.mjs and retry.test.mjs). Source of truth is
 * the exported escapeHtml in src/lib/email/notifications.ts.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

// Mirror of the pure logic (kept in sync with notifications.ts)
function escapeHtml(s) {
  if (s == null) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

describe("escapeHtml", () => {
  test("escapes basic special characters", () => {
    assert.equal(escapeHtml("&"), "&amp;");
    assert.equal(escapeHtml("<"), "&lt;");
    assert.equal(escapeHtml(">"), "&gt;");
    assert.equal(escapeHtml('"'), "&quot;");
    assert.equal(escapeHtml("'"), "&#39;");
    assert.equal(escapeHtml("a&b<c>d\"e'f"), "a&amp;b&lt;c&gt;d&quot;e&#39;f");
  });

  test("already-safe strings pass through unchanged", () => {
    assert.equal(escapeHtml("Hello World"), "Hello World");
    assert.equal(escapeHtml("Event 2026"), "Event 2026");
    assert.equal(escapeHtml("https://example.com/path"), "https://example.com/path");
  });

  test("empty and nullish inputs handled safely", () => {
    assert.equal(escapeHtml(""), "");
    assert.equal(escapeHtml(null), "");
    assert.equal(escapeHtml(undefined), "");
  });

  test("realistic event name + URL snippet", () => {
    const name = "Summer Concert & Party <VIP>";
    const url = "https://www.eventbrite.com/e/summer-concert?ref=dashboard";
    const escapedName = escapeHtml(name);
    const escapedUrl = escapeHtml(url);
    assert.equal(escapedName, "Summer Concert &amp; Party &lt;VIP&gt;");
    assert.equal(escapedUrl, "https://www.eventbrite.com/e/summer-concert?ref=dashboard");
    // Combined as it would appear in HTML
    const snippet = `<strong>${escapedName}</strong> <a href="${escapedUrl}">View</a>`;
    assert.ok(snippet.includes("&amp;"));
    assert.ok(snippet.includes("&lt;"));
    assert.ok(!snippet.includes("<VIP>"));
  });

  test("numbers and other primitives are stringified", () => {
    assert.equal(escapeHtml(123), "123");
    assert.equal(escapeHtml(true), "true");
  });
});
