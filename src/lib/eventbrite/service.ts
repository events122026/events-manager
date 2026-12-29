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
  MediaUploadInstructions,
  EventbriteMediaImage,
} from "./types";
import { EventbriteApiError } from "./types";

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

/**
 * Upload an event logo via the official 3-step Eventbrite media flow:
 * 1. GET /v3/media/upload/?type=image-event-logo → instructions + upload_token
 * 2. POST multipart file to the returned upload_url
 * 3. POST /v3/media/upload/ with upload_token + 2:1 crop_mask → image id
 *
 * Accepts a Buffer (or Uint8Array) and optional mime/filename.
 * Returns the Eventbrite media image (id + url).
 *
 * Docs: https://www.eventbrite.com/platform/docs/image-upload
 */
export async function uploadEventLogo(
  fileBuffer: Buffer | Uint8Array,
  options: {
    mimeType?: string;
    filename?: string;
    /** Optional crop; defaults to a 2:1 mask from top-left */
    cropMask?: {
      top_left: { x: number; y: number };
      width: number;
      height: number;
    };
  } = {}
): Promise<EventbriteMediaImage> {
  const token = config.eventbrite.privateToken();
  const baseUrl = config.eventbrite.baseUrl;
  const mimeType = options.mimeType || "image/jpeg";
  const filename =
    options.filename ||
    (mimeType.includes("png") ? "event-logo.png" : "event-logo.jpg");

  // Step 1: retrieve upload instructions
  const instructionsUrl = new URL(`${baseUrl}/media/upload/`);
  instructionsUrl.searchParams.set("type", "image-event-logo");

  const instructionsRes = await fetch(instructionsUrl.toString(), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });

  if (!instructionsRes.ok) {
    const body = await instructionsRes.json().catch(() => null);
    throw new EventbriteApiError(
      `Failed to get media upload instructions: ${instructionsRes.status}`,
      instructionsRes.status,
      body
    );
  }

  const instructions = (await instructionsRes.json()) as MediaUploadInstructions;
  const {
    upload_token,
    upload_url,
    upload_data = {},
    file_parameter_name = "file",
  } = instructions;

  if (!upload_token || !upload_url) {
    throw new EventbriteApiError(
      "Media upload instructions missing upload_token or upload_url",
      502,
      instructions
    );
  }

  // Step 2: multipart upload to the returned URL (often S3-style)
  const form = new FormData();
  for (const [key, value] of Object.entries(upload_data)) {
    form.append(key, value);
  }
  // Node 18+ FormData accepts Blob. Convert to Uint8Array to satisfy strict
  // BlobPart typing (Buffer's ArrayBufferLike vs ArrayBuffer incompatibility in TS 5+).
  const uint8 = new Uint8Array(fileBuffer);
  const blob = new Blob([uint8], { type: mimeType });
  form.append(file_parameter_name, blob, filename);

  const uploadRes = await fetch(upload_url, {
    method: "POST",
    body: form,
    // Do not set Content-Type — boundary is set automatically
  });

  if (!uploadRes.ok) {
    const text = await uploadRes.text().catch(() => "");
    throw new EventbriteApiError(
      `Media file upload failed: ${uploadRes.status} ${text.slice(0, 200)}`,
      uploadRes.status,
      text
    );
  }

  // Step 3: notify Eventbrite with upload_token + 2:1 crop_mask
  const crop_mask = options.cropMask ?? {
    top_left: { x: 1, y: 1 },
    width: 1280,
    height: 640,
  };

  const notifyBody = {
    upload_token,
    crop_mask,
  };

  const image = await eventbriteFetch<EventbriteMediaImage>(`/media/upload/`, {
    method: "POST",
    body: notifyBody,
  });

  if (!image?.id) {
    throw new EventbriteApiError(
      "Media notify succeeded but no image id returned",
      502,
      image
    );
  }

  return image;
}

/**
 * Helper: parse a data URL (data:image/...;base64,...) into Buffer + mime.
 */
export function dataUrlToBuffer(dataUrl: string): {
  buffer: Buffer;
  mimeType: string;
} {
  const match = /^data:([^;]+);base64,(.+)$/i.exec(dataUrl);
  if (!match) {
    throw new Error("Invalid data URL for image");
  }
  const mimeType = match[1];
  const buffer = Buffer.from(match[2], "base64");
  return { buffer, mimeType };
}

/** Category / subcategory / format lookups for form dropdowns */
export interface EventbriteCategory {
  id: string;
  name: string;
  short_name?: string;
  resource_uri?: string;
}

export interface EventbriteSubcategory {
  id: string;
  name: string;
  parent_category_id?: string;
}

export interface EventbriteFormat {
  id: string;
  name: string;
  short_name?: string;
}

/**
 * Fetch categories (and nested subcategories when available).
 * Endpoint: GET /v3/categories/
 */
export async function listCategories(): Promise<
  Array<EventbriteCategory & { subcategories?: EventbriteSubcategory[] }>
> {
  const data = await eventbriteFetch<{
    categories?: Array<
      EventbriteCategory & { subcategories?: EventbriteSubcategory[] }
    >;
  }>("/categories/");
  return data.categories ?? [];
}

/**
 * Fetch event formats (Event Type).
 * Endpoint: GET /v3/formats/
 */
export async function listFormats(): Promise<EventbriteFormat[]> {
  const data = await eventbriteFetch<{ formats?: EventbriteFormat[] }>(
    "/formats/"
  );
  return data.formats ?? [];
}

