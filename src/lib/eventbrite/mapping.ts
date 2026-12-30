/**
 * Pure mapping helpers: Eventbrite event → local event fields.
 * Used by POST /api/events/[id]/sync-from-eventbrite.
 * Keep side-effect free so unit tests can cover the rules.
 */

import type { EventStatus } from "@/lib/types/event";
import type { EventbriteEvent } from "@/lib/eventbrite/types";

/** Map Eventbrite status string to local EventStatus. */
export function mapStatus(ebStatus?: string): EventStatus {
  const s = (ebStatus || "").toLowerCase();
  if (s === "live" || s === "started" || s === "ended" || s === "completed") return "live";
  if (s === "canceled" || s === "cancelled") return "canceled";
  if (s === "draft") return "draft";
  // Fallback: treat unknown non-empty as live (published-ish), empty as draft
  return s ? "live" : "draft";
}

export interface MappedEventFields {
  status: EventStatus;
  title: string;
  description?: string;
  start: string;
  end: string;
  timezone?: string;
  eventbriteImageId?: string | null;
  imageUrl?: string;
  eventbriteUrl?: string;
}

/**
 * Minimal local shape needed for fallbacks.
 * Matches the fields we read in the sync route.
 */
export interface LocalEventFallback {
  title: string;
  description?: string;
  start: string;
  end: string;
  timezone?: string;
  eventbriteImageId?: string | null;
  imageUrl?: string;
  eventbriteUrl?: string;
}

/**
 * Map an Eventbrite event response onto local fields,
 * falling back to the existing local values when EB fields are missing.
 */
export function mapEventFromEventbrite(
  eb: EventbriteEvent,
  local: LocalEventFallback
): MappedEventFields {
  const status = mapStatus(eb.status);
  const title = eb.name?.text || eb.name?.html || local.title;
  const description = eb.description?.text || eb.description?.html || local.description;
  const start = eb.start?.utc || eb.start?.local || local.start;
  const end = eb.end?.utc || eb.end?.local || local.end;
  const timezone = eb.start?.timezone || local.timezone;

  const logoId = eb.logo_id ?? eb.logo?.id ?? local.eventbriteImageId;
  const imageUrl = eb.logo?.url || eb.logo?.original?.url || local.imageUrl;
  const eventbriteUrl = eb.url || local.eventbriteUrl;

  return {
    status,
    title,
    description,
    start,
    end,
    timezone,
    eventbriteImageId: logoId,
    imageUrl,
    eventbriteUrl,
  };
}
