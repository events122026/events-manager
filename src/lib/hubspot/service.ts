/**
 * HubSpot CRM service (contacts).
 * Uses CRM API v3.
 * Docs: https://developers.hubspot.com/docs/api/crm/contacts
 */

import { config } from "@/lib/config";
import { withRetry } from "@/lib/retry";

const HUBSPOT_BASE = "https://api.hubapi.com";

export interface HubSpotContactProperties {
  email: string;
  firstname?: string;
  lastname?: string;
  eventbrite_event_id?: string;
  event_name?: string;
  ticket_type?: string;
  order_id?: string;
  registration_date?: string;
  [key: string]: string | undefined;
}

export interface HubSpotContact {
  id: string;
  properties: Record<string, string | null>;
  createdAt?: string;
  updatedAt?: string;
}

class HubSpotApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body?: unknown
  ) {
    super(message);
    this.name = "HubSpotApiError";
  }
}

async function hubspotFetch<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH";
    body?: unknown;
    searchParams?: Record<string, string>;
  } = {}
): Promise<T> {
  const token = config.hubspot.accessToken();
  if (!token) {
    throw new HubSpotApiError("HUBSPOT_ACCESS_TOKEN is not configured", 500);
  }

  const url = new URL(`${HUBSPOT_BASE}${path}`);
  if (options.searchParams) {
    Object.entries(options.searchParams).forEach(([k, v]) => {
      url.searchParams.set(k, v);
    });
  }

  const res = await fetch(url.toString(), {
    method: options.method || "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new HubSpotApiError(
      `HubSpot API error ${res.status}`,
      res.status,
      body
    );
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/**
 * Search for a contact by email. Returns null if not found.
 */
export async function searchContactByEmail(
  email: string
): Promise<HubSpotContact | null> {
  try {
    return await hubspotFetch<HubSpotContact>(
      `/crm/v3/objects/contacts/${encodeURIComponent(email)}`,
      {
        searchParams: { idProperty: "email" },
      }
    );
  } catch (err) {
    if (err instanceof HubSpotApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

/**
 * Create a new contact.
 */
export async function createContact(
  properties: HubSpotContactProperties
): Promise<HubSpotContact> {
  return hubspotFetch<HubSpotContact>("/crm/v3/objects/contacts", {
    method: "POST",
    body: { properties },
  });
}

/**
 * Update an existing contact by ID.
 */
export async function updateContact(
  contactId: string,
  properties: Partial<HubSpotContactProperties>
): Promise<HubSpotContact> {
  return hubspotFetch<HubSpotContact>(
    `/crm/v3/objects/contacts/${contactId}`,
    {
      method: "PATCH",
      body: { properties },
    }
  );
}

/**
 * Upsert contact by email: search first, then create or update.
 * Returns the contact and whether it was newly created.
 * Wrapped with simple retry for transient failures.
 */
export async function upsertContactByEmail(
  properties: HubSpotContactProperties
): Promise<{ contact: HubSpotContact; isNew: boolean }> {
  return withRetry(async () => {
    const existing = await searchContactByEmail(properties.email);

    if (existing) {
      const updated = await updateContact(existing.id, properties);
      return { contact: updated, isNew: false };
    }

    const created = await createContact(properties);
    return { contact: created, isNew: true };
  }, { maxAttempts: 3 });
}

export { HubSpotApiError };
