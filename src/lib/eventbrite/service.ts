/**
 * Eventbrite service layer.
 * High-level, well-typed functions used by API routes.
 */

import { config } from "@/lib/config";
import { eventbriteFetch } from "./client";
import type {
  EventbriteEvent,
  CreateEventbriteEventPayload,
  UpdateEventbriteEventPayload,
  CreateTicketClassPayload,
  EventbriteTicketClass,
  EventbriteAttendee,
  EventbriteOrder,
  EventbritePaginatedResponse,
} from "./types";

const orgId = () => config.eventbrite.organizationId();

/**
 * Create a draft event under the organization.
 */
export async function createEvent(
  payload: CreateEventbriteEventPayload
): Promise<EventbriteEvent> {
  return eventbriteFetch<EventbriteEvent>(
    `/organizations/${orgId()}/events/`,
    {
      method: "POST",
      body: payload,
    }
  );
}

/**
 * Create a ticket class for an existing event.
 * Required for the event to be useful / publishable.
 */
export async function createTicketClass(
  eventId: string,
  payload: CreateTicketClassPayload
): Promise<EventbriteTicketClass> {
  return eventbriteFetch<EventbriteTicketClass>(
    `/events/${eventId}/ticket_classes/`,
    {
      method: "POST",
      body: payload,
    }
  );
}

/**
 * List ticket classes for an event.
 */
export async function listTicketClasses(
  eventId: string
): Promise<EventbriteTicketClass[]> {
  const data = await eventbriteFetch<{
    ticket_classes?: EventbriteTicketClass[];
  }>(`/events/${eventId}/ticket_classes/`);
  return data.ticket_classes ?? [];
}

/**
 * Update an existing event.
 */
export async function updateEvent(
  eventId: string,
  payload: UpdateEventbriteEventPayload
): Promise<EventbriteEvent> {
  return eventbriteFetch<EventbriteEvent>(`/events/${eventId}/`, {
    method: "POST", // Eventbrite uses POST for updates
    body: payload,
  });
}

/**
 * Publish a draft event (makes it live).
 */
export async function publishEvent(eventId: string): Promise<EventbriteEvent> {
  return eventbriteFetch<EventbriteEvent>(`/events/${eventId}/publish/`, {
    method: "POST",
  });
}

/**
 * Cancel an event.
 */
export async function cancelEvent(eventId: string): Promise<EventbriteEvent> {
  return eventbriteFetch<EventbriteEvent>(`/events/${eventId}/cancel/`, {
    method: "POST",
  });
}

/**
 * Delete an event.
 * Note: Eventbrite has restrictions when free orders exist.
 */
export async function deleteEvent(eventId: string): Promise<void> {
  await eventbriteFetch<void>(`/events/${eventId}/`, {
    method: "DELETE",
  });
}

/**
 * Get attendees for an event (handles basic pagination).
 */
export async function getAttendees(
  eventId: string,
  options: { page?: number; pageSize?: number } = {}
): Promise<EventbriteAttendee[]> {
  const { page = 1, pageSize = 50 } = options;

  const data = await eventbriteFetch<
    EventbritePaginatedResponse<EventbriteAttendee> & {
      attendees: EventbriteAttendee[];
    }
  >(`/events/${eventId}/attendees/`, {
    searchParams: {
      page,
      page_size: pageSize,
    },
  });

  return data.attendees ?? [];
}

/**
 * Get orders for an event (handles basic pagination).
 */
export async function getOrders(
  eventId: string,
  options: { page?: number; pageSize?: number } = {}
): Promise<EventbriteOrder[]> {
  const { page = 1, pageSize = 50 } = options;

  const data = await eventbriteFetch<
    EventbritePaginatedResponse<EventbriteOrder> & {
      orders: EventbriteOrder[];
    }
  >(`/events/${eventId}/orders/`, {
    searchParams: {
      page,
      page_size: pageSize,
    },
  });

  return data.orders ?? [];
}

/**
 * Helper: fetch a single event by ID (useful for status checks).
 */
export async function getEvent(eventId: string): Promise<EventbriteEvent> {
  return eventbriteFetch<EventbriteEvent>(`/events/${eventId}/`);
}
