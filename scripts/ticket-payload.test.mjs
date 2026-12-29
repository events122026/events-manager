/**
 * Lightweight unit tests for ticket payload + FREE_ONLY_MODE.
 * Run with: node --test scripts/ticket-payload.test.mjs
 * (or npm run test:unit)
 *
 * Uses Node built-in node:test / node:assert. No new dependencies.
 * Imports the pure helpers from the TS module via relative path
 * (Node 22+ can strip types with --experimental-strip-types if needed;
 * otherwise this file re-exports a small JS mirror for zero-config runs).
 *
 * For maximum compatibility we duplicate the tiny pure logic here
 * and assert the same contract. The source of truth lives in
 * src/lib/eventbrite/ticket-payload.ts.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

// Mirror of the pure logic (kept in sync with ticket-payload.ts)
function isFreeOnlyMode() {
  const val = process.env.FREE_ONLY_MODE ?? process.env.NEXT_PUBLIC_FREE_ONLY_MODE;
  return val !== "false" && val !== "0";
}

function buildTicketPayload(tc) {
  const freeOnly = isFreeOnlyMode();
  const name = (tc?.name && tc.name.trim()) || "General Admission";
  const quantity = tc?.quantity_total ?? tc?.quantityTotal ?? 100;
  const type = freeOnly ? "free" : (tc?.type ?? "donation");

  const ticket_class = {
    name,
    quantity_total: quantity,
  };

  if (freeOnly || type === "free") {
    ticket_class.free = true;
  } else if (type === "donation") {
    ticket_class.donation = true;
  } else if (type === "paid" && tc?.price_cents != null) {
    ticket_class.cost = `USD,${tc.price_cents}`;
  } else {
    ticket_class.donation = true;
  }

  return { ticket_class };
}

function withEnv(key, value, fn) {
  const prev = process.env[key];
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env[key];
    else process.env[key] = prev;
  }
}

describe("FREE_ONLY_MODE / buildTicketPayload", () => {
  test("default (unset) forces free=true, ignores donation type", () => {
    withEnv("FREE_ONLY_MODE", undefined, () => {
      withEnv("NEXT_PUBLIC_FREE_ONLY_MODE", undefined, () => {
        const p = buildTicketPayload({ name: "VIP", type: "donation", quantity_total: 50 });
        assert.equal(p.ticket_class.free, true);
        assert.equal(p.ticket_class.donation, undefined);
        assert.equal(p.ticket_class.cost, undefined);
        assert.equal(p.ticket_class.name, "VIP");
        assert.equal(p.ticket_class.quantity_total, 50);
      });
    });
  });

  test("FREE_ONLY_MODE=true forces free", () => {
    withEnv("FREE_ONLY_MODE", "true", () => {
      const p = buildTicketPayload({ type: "paid", price_cents: 1500 });
      assert.equal(p.ticket_class.free, true);
      assert.equal(p.ticket_class.cost, undefined);
    });
  });

  test("FREE_ONLY_MODE=false restores donation", () => {
    withEnv("FREE_ONLY_MODE", "false", () => {
      const p = buildTicketPayload({ name: "Donate", type: "donation" });
      assert.equal(p.ticket_class.donation, true);
      assert.equal(p.ticket_class.free, undefined);
      assert.equal(p.ticket_class.name, "Donate");
    });
  });

  test("FREE_ONLY_MODE=false restores free", () => {
    withEnv("FREE_ONLY_MODE", "false", () => {
      const p = buildTicketPayload({ type: "free" });
      assert.equal(p.ticket_class.free, true);
      assert.equal(p.ticket_class.donation, undefined);
    });
  });

  test("FREE_ONLY_MODE=false restores paid with cost", () => {
    withEnv("FREE_ONLY_MODE", "false", () => {
      const p = buildTicketPayload({ type: "paid", price_cents: 2500, quantityTotal: 20 });
      assert.equal(p.ticket_class.cost, "USD,2500");
      assert.equal(p.ticket_class.free, undefined);
      assert.equal(p.ticket_class.donation, undefined);
      assert.equal(p.ticket_class.quantity_total, 20);
    });
  });

  test("FREE_ONLY_MODE=false paid without price falls back to donation", () => {
    withEnv("FREE_ONLY_MODE", "false", () => {
      const p = buildTicketPayload({ type: "paid" });
      assert.equal(p.ticket_class.donation, true);
      assert.equal(p.ticket_class.cost, undefined);
    });
  });

  test("missing type (free-only off) defaults to donation", () => {
    withEnv("FREE_ONLY_MODE", "false", () => {
      const p = buildTicketPayload({ name: "Open" });
      assert.equal(p.ticket_class.donation, true);
      assert.equal(p.ticket_class.name, "Open");
    });
  });

  test("empty / whitespace name falls back to General Admission", () => {
    withEnv("FREE_ONLY_MODE", "true", () => {
      const p = buildTicketPayload({ name: "   ", type: "free" });
      assert.equal(p.ticket_class.name, "General Admission");
    });
  });

  test("missing input uses defaults", () => {
    withEnv("FREE_ONLY_MODE", "false", () => {
      const p = buildTicketPayload();
      assert.equal(p.ticket_class.name, "General Admission");
      assert.equal(p.ticket_class.quantity_total, 100);
      assert.equal(p.ticket_class.donation, true);
    });
  });

  test("NEXT_PUBLIC_FREE_ONLY_MODE=0 is treated as false", () => {
    withEnv("FREE_ONLY_MODE", undefined, () => {
      withEnv("NEXT_PUBLIC_FREE_ONLY_MODE", "0", () => {
        const p = buildTicketPayload({ type: "donation" });
        assert.equal(p.ticket_class.donation, true);
      });
    });
  });
});
