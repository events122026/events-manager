/**
 * Firestore repository for local event tracking.
 * Collection: "events"
 */

import { getDb } from "@/lib/firebase-admin";
import type {
  LocalEvent,
  CreateLocalEventInput,
  UpdateLocalEventInput,
  EventStatus,
} from "@/lib/types/event";

const COLLECTION = "events";

function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Recursively strip keys whose value is undefined.
 * Nested plain objects are cleaned; empty nested objects are omitted.
 */
function stripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue;
    if (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      !(value instanceof Date)
    ) {
      const nested = stripUndefined(value as Record<string, unknown>);
      if (Object.keys(nested).length > 0) {
        result[key] = nested;
      }
    } else {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Create a new local event document.
 */
export async function createLocalEvent(
  input: CreateLocalEventInput
): Promise<LocalEvent> {
  const db = getDb();
  const ref = db.collection(COLLECTION).doc();
  const timestamp = nowIso();

  const event: LocalEvent = {
    id: ref.id,
    eventbriteId: null,
    status: input.status ?? "draft",
    title: input.title,
    description: input.description,
    start: input.start,
    end: input.end,
    timezone: input.timezone,
    venue: input.venue,
    capacity: input.capacity,
    currency: input.currency ?? "USD",
    online_event: input.online_event,
    online_url: input.online_url,
    imageData: input.imageData,
    eventbriteImageId: input.eventbriteImageId,
    imageUrl: input.imageUrl,
    ticketClasses: input.ticketClasses,
    lastSyncedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  // Strip undefined for Firestore, then re-assert required fields for the return type.
  const cleaned = stripUndefined(
    event as unknown as Record<string, unknown>
  ) as unknown as LocalEvent;

  cleaned.id = event.id;
  cleaned.eventbriteId = event.eventbriteId;
  cleaned.status = event.status;
  cleaned.title = event.title;
  cleaned.start = event.start;
  cleaned.end = event.end;
  cleaned.currency = event.currency ?? "USD";
  cleaned.lastSyncedAt = event.lastSyncedAt;
  cleaned.createdAt = event.createdAt;
  cleaned.updatedAt = event.updatedAt;

  await ref.set(cleaned);
  return cleaned;
}

/**
 * Get a local event by ID.
 */
export async function getLocalEvent(id: string): Promise<LocalEvent | null> {
  const db = getDb();
  const snap = await db.collection(COLLECTION).doc(id).get();
  if (!snap.exists) return null;
  return snap.data() as LocalEvent;
}

/**
 * Update a local event.
 */
export async function updateLocalEvent(
  id: string,
  input: UpdateLocalEventInput
): Promise<LocalEvent> {
  const db = getDb();
  const ref = db.collection(COLLECTION).doc(id);

  const updates = stripUndefined({
    ...input,
    updatedAt: nowIso(),
  } as Record<string, unknown>);

  if (Object.keys(updates).length > 0) {
    await ref.update(updates);
  }

  const updated = await getLocalEvent(id);
  if (!updated) {
    throw new Error(`Event ${id} not found after update`);
  }
  return updated;
}

/**
 * Set Eventbrite ID and optionally status after a successful API call.
 */
export async function linkEventbriteId(
  id: string,
  eventbriteId: string,
  status?: EventStatus
): Promise<LocalEvent> {
  const updates: UpdateLocalEventInput = {
    eventbriteId,
    lastSyncedAt: nowIso(),
  };
  if (status) updates.status = status;
  return updateLocalEvent(id, updates);
}

/**
 * List recent local events (simple, no pagination yet).
 */
export async function listLocalEvents(
  limit = 50
): Promise<LocalEvent[]> {
  const db = getDb();
  const snap = await db
    .collection(COLLECTION)
    .orderBy("createdAt", "desc")
    .limit(limit)
    .get();

  return snap.docs.map((doc) => doc.data() as LocalEvent);
}

/**
 * Soft-delete / mark as deleted.
 */
export async function markEventDeleted(id: string): Promise<void> {
  await updateLocalEvent(id, {
    status: "deleted",
    lastSyncedAt: nowIso(),
  });
}
