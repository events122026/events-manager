/**
 * Lightweight unit tests for withRetry (src/lib/retry.ts).
 * Run with: node --test scripts/retry.test.mjs
 * (or npm run test:unit)
 *
 * Uses Node built-in node:test / node:assert. No new dependencies.
 * Duplicates the pure logic for zero-config runs (same approach as
 * ticket-payload.test.mjs). Source of truth is src/lib/retry.ts.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

// Mirror of the pure logic (kept in sync with src/lib/retry.ts)
const defaultShouldRetry = (err) => {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    if (msg.includes("fetch") || msg.includes("network") || msg.includes("timeout")) {
      return true;
    }
  }
  const status = err?.status;
  if (status && (status >= 500 || status === 429)) return true;
  return false;
};

async function withRetry(fn, options = {}) {
  const maxAttempts = options.maxAttempts ?? 3;
  const initialDelayMs = options.initialDelayMs ?? 200;
  const maxDelayMs = options.maxDelayMs ?? 2000;
  const shouldRetry = options.shouldRetry ?? defaultShouldRetry;

  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt === maxAttempts || !shouldRetry(err, attempt)) {
        throw err;
      }
      const delay = Math.min(initialDelayMs * 2 ** (attempt - 1), maxDelayMs);
      // console.warn omitted in tests
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

describe("withRetry", () => {
  test("success on first try", async () => {
    let calls = 0;
    const result = await withRetry(async () => {
      calls++;
      return "ok";
    });
    assert.equal(result, "ok");
    assert.equal(calls, 1);
  });

  test("retries on 5xx then succeeds", async () => {
    let calls = 0;
    const result = await withRetry(
      async () => {
        calls++;
        if (calls < 3) {
          const err = new Error("server error");
          err.status = 503;
          throw err;
        }
        return "recovered";
      },
      { maxAttempts: 3, initialDelayMs: 1 }
    );
    assert.equal(result, "recovered");
    assert.equal(calls, 3);
  });

  test("retries on 429", async () => {
    let calls = 0;
    const result = await withRetry(
      async () => {
        calls++;
        if (calls === 1) {
          const err = new Error("rate limited");
          err.status = 429;
          throw err;
        }
        return "ok";
      },
      { maxAttempts: 2, initialDelayMs: 1 }
    );
    assert.equal(result, "ok");
    assert.equal(calls, 2);
  });

  test("retries on network-like error message", async () => {
    let calls = 0;
    const result = await withRetry(
      async () => {
        calls++;
        if (calls === 1) throw new Error("fetch failed: network error");
        return "ok";
      },
      { maxAttempts: 2, initialDelayMs: 1 }
    );
    assert.equal(result, "ok");
    assert.equal(calls, 2);
  });

  test("exhausts after max attempts on retryable error", async () => {
    let calls = 0;
    await assert.rejects(
      () =>
        withRetry(
          async () => {
            calls++;
            const err = new Error("always fails");
            err.status = 500;
            throw err;
          },
          { maxAttempts: 3, initialDelayMs: 1 }
        ),
      (err) => err.status === 500
    );
    assert.equal(calls, 3);
  });

  test("non-retryable 4xx fails immediately", async () => {
    let calls = 0;
    await assert.rejects(
      () =>
        withRetry(
          async () => {
            calls++;
            const err = new Error("bad request");
            err.status = 400;
            throw err;
          },
          { maxAttempts: 5, initialDelayMs: 1 }
        ),
      (err) => err.status === 400
    );
    assert.equal(calls, 1);
  });

  test("custom shouldRetry can force no retry", async () => {
    let calls = 0;
    await assert.rejects(
      () =>
        withRetry(
          async () => {
            calls++;
            throw new Error("nope");
          },
          { maxAttempts: 3, initialDelayMs: 1, shouldRetry: () => false }
        ),
      /nope/
    );
    assert.equal(calls, 1);
  });

  test("call count matches expected retries (backoff not timed)", async () => {
    let calls = 0;
    const result = await withRetry(
      async () => {
        calls++;
        if (calls < 2) {
          const err = new Error("timeout");
          throw err;
        }
        return "done";
      },
      { maxAttempts: 2, initialDelayMs: 1 }
    );
    assert.equal(result, "done");
    assert.equal(calls, 2);
  });
});
