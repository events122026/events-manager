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
import { FieldValue } from "firebase-admin/firestore";

const COLLECTION = "events";

function nowIso(): string {
  return new Date().toISOString();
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
    ticketClasses: input.ticketClasses,
    lastSyncedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  await ref.set(event);
  return event;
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

  const updates = {
    ...input,
    updatedAt: nowIso(),
  };

  await ref.update(updates);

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
