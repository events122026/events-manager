/**
 * Low-level Eventbrite HTTP client with rate-limit awareness.
 */

import { config } from "@/lib/config";
import { EventbriteApiError } from "./types";

const MAX_RETRIES = 3;
const DEFAULT_RETRY_AFTER_MS = 2000;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  searchParams?: Record<string, string | number | boolean | undefined>;
}

export async function eventbriteFetch<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = "GET", body, searchParams } = options;
  const token = config.eventbrite.privateToken();
  const baseUrl = config.eventbrite.baseUrl;

  const url = new URL(`${baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
  if (searchParams) {
    Object.entries(searchParams).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    });
  }

  let attempt = 0;

  while (attempt <= MAX_RETRIES) {
    const response = await fetch(url.toString(), {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const remaining = response.headers.get("X-RateLimit-Remaining");
    const reset = response.headers.get("X-RateLimit-Reset");

    // Rate limited
    if (response.status === 429) {
      const retryAfterHeader = response.headers.get("Retry-After");
      const retryAfterMs = retryAfterHeader
        ? parseInt(retryAfterHeader, 10) * 1000
        : DEFAULT_RETRY_AFTER_MS * (attempt + 1);

      if (attempt < MAX_RETRIES) {
        await sleep(retryAfterMs);
        attempt++;
        continue;
      }

      throw new EventbriteApiError(
        "Eventbrite rate limit exceeded",
        429,
        await safeJson(response),
        remaining ? parseInt(remaining, 10) : null,
        reset ? parseInt(reset, 10) : null
      );
    }

    if (!response.ok) {
      const errorBody = await safeJson(response);
      throw new EventbriteApiError(
        `Eventbrite API error ${response.status}: ${JSON.stringify(errorBody)}`,
        response.status,
        errorBody,
        remaining ? parseInt(remaining, 10) : null,
        reset ? parseInt(reset, 10) : null
      );
    }

    // 204 No Content
    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  throw new EventbriteApiError("Max retries exceeded", 429);
}

async function safeJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
