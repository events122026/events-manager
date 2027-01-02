/**
 * Lightweight unit tests for ExternalLink aria-label / title construction.
 * Run with: node --test scripts/external-link.test.mjs
 * (or npm run test:unit)
 *
 * Uses Node built-in node:test / node:assert. No new dependencies.
 * Duplicates the pure logic for zero-config runs (same approach as
 * other scripts/*.test.mjs). Source of truth is the exported
 * buildExternalLinkA11y in src/lib/a11y/external-link.ts.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

// Mirror of the pure logic (kept in sync with external-link.ts)
function buildExternalLinkA11y(options) {
  let ariaLabel = options.ariaLabel;
  if (!ariaLabel) {
    const text =
      typeof options.children === "string"
        ? options.children.replace(/\s*↗\s*$/, "").trim()
        : "";
    if (text) {
      ariaLabel = `${text} (opens in a new tab)`;
    }
  }
  const finalTitle = options.title ?? ariaLabel;
  return { ariaLabel, title: finalTitle };
}

describe("buildExternalLinkA11y", () => {
  test("string children → aria-label with suffix, trailing ↗ stripped", () => {
    const result = buildExternalLinkA11y({ children: "Health check ↗" });
    assert.equal(result.ariaLabel, "Health check (opens in a new tab)");
    assert.equal(result.title, "Health check (opens in a new tab)");

    const result2 = buildExternalLinkA11y({ children: "View on Eventbrite" });
    assert.equal(result2.ariaLabel, "View on Eventbrite (opens in a new tab)");
  });

  test("explicit aria-label prop used as-is", () => {
    const result = buildExternalLinkA11y({
      children: "Health check",
      ariaLabel: "Custom label",
    });
    assert.equal(result.ariaLabel, "Custom label");
    assert.equal(result.title, "Custom label");

    const withSuffix = buildExternalLinkA11y({
      ariaLabel: "Already has (opens in a new tab)",
    });
    assert.equal(withSuffix.ariaLabel, "Already has (opens in a new tab)");
  });

  test("non-string children → no auto aria-label", () => {
    const result = buildExternalLinkA11y({ children: null });
    assert.equal(result.ariaLabel, undefined);
    assert.equal(result.title, undefined);

    const result2 = buildExternalLinkA11y({ children: 123 });
    assert.equal(result2.ariaLabel, undefined);

    const result3 = buildExternalLinkA11y({ children: { type: "span" } });
    assert.equal(result3.ariaLabel, undefined);
  });

  test("title defaults to aria-label, can be overridden", () => {
    const defaultTitle = buildExternalLinkA11y({ children: "Link" });
    assert.equal(defaultTitle.title, "Link (opens in a new tab)");

    const overridden = buildExternalLinkA11y({
      children: "Link",
      title: "Custom title",
    });
    assert.equal(overridden.ariaLabel, "Link (opens in a new tab)");
    assert.equal(overridden.title, "Custom title");

    const propOverride = buildExternalLinkA11y({
      ariaLabel: "Aria",
      title: "Title only",
    });
    assert.equal(propOverride.ariaLabel, "Aria");
    assert.equal(propOverride.title, "Title only");
  });

  test("empty string children after strip → no aria-label", () => {
    const result = buildExternalLinkA11y({ children: "  ↗  " });
    assert.equal(result.ariaLabel, undefined);
    assert.equal(result.title, undefined);

    const empty = buildExternalLinkA11y({ children: "" });
    assert.equal(empty.ariaLabel, undefined);
  });
});
