/**
 * Eventbrite API v3 types (subset we need)
 * Docs: https://www.eventbrite.com/platform/docs/
 */

export interface EventbriteEvent {
  id: string;
  name: { text: string; html?: string };
  description?: { text: string; html?: string };
  start: { timezone: string; local: string; utc: string };
  end: { timezone: string; local: string; utc: string };
  url?: string;
  capacity?: number | null;
  status?: string; // draft, live, canceled, etc.
  currency?: string;
  online_event?: boolean;
  listed?: boolean;
  shareable?: boolean;
  invite_only?: boolean;
  show_remaining?: boolean;
  organization_id?: string;
  venue_id?: string | null;
  category_id?: string | null;
  subcategory_id?: string | null;
  format_id?: string | null;
  logo_id?: string | null;
  logo?: {
    id?: string;
    url?: string;
    original?: { url?: string; width?: number; height?: number };
  } | null;
}

export interface CreateEventbriteEventPayload {
  event: {
    name: { html: string };
    description?: { html: string };
    start: { timezone: string; utc: string };
    end: { timezone: string; utc: string };
    currency: string;
    online_event?: boolean;
    listed?: boolean;
    shareable?: boolean;
    invite_only?: boolean;
    capacity?: number;
    venue_id?: string;
    logo_id?: string;
    category_id?: string;
    subcategory_id?: string;
    format_id?: string;
  };
}

export interface UpdateEventbriteEventPayload {
  event: Partial<{
    name: { html: string };
    description: { html: string };
    start: { timezone: string; utc: string };
    end: { timezone: string; utc: string };
    currency: string;
    online_event: boolean;
    listed: boolean;
    capacity: number;
    venue_id: string | null;
    logo_id: string;
    category_id: string | null;
    subcategory_id: string | null;
    format_id: string | null;
  }>;
}

export interface CreateTicketClassPayload {
  ticket_class: {
    name: string;
    free?: boolean;
    donation?: boolean;
    quantity_total?: number;
    cost?: string; // e.g. "USD,1000"
  };
}

export interface EventbriteTicketClass {
  id: string;
  name: string;
  free?: boolean;
  donation?: boolean;
  quantity_total?: number;
  cost?: { value: number; currency: string; display: string } | null;
}

export interface EventbriteAttendee {
  id: string;
  profile: {
    name?: string;
    email: string;
    first_name?: string;
    last_name?: string;
  };
  status?: string;
  ticket_class_id?: string;
  ticket_class_name?: string;
  order_id?: string;
  created?: string;
  event_id?: string;
}

export interface EventbriteOrder {
  id: string;
  name?: string;
  email?: string;
  status?: string;
  created?: string;
  event_id?: string;
  costs?: {
    base_price?: { value: number; currency: string; display: string };
    gross?: { value: number; currency: string; display: string };
  };
}

export interface EventbritePaginatedResponse<T> {
  pagination: {
    object_count: number;
    page_number: number;
    page_size: number;
    page_count: number;
    has_more_items: boolean;
  };
  [key: string]: T[] | EventbritePaginatedResponse<T>["pagination"];
}

/** Response from GET /v3/media/upload/?type=image-event-logo */
export interface MediaUploadInstructions {
  upload_token: string;
  upload_url: string;
  upload_method?: string;
  file_parameter_name?: string;
  upload_data?: Record<string, string>;
}

/** Response after notifying API of completed upload */
export interface EventbriteMediaImage {
  id: string;
  url?: string;
  original?: {
    url?: string;
    width?: number;
    height?: number;
  };
  crop_mask?: {
    top_left?: { x: number; y: number };
    width?: number;
    height?: number;
  };
  aspect_ratio?: string;
}

export class EventbriteApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body?: unknown,
    public rateLimitRemaining?: number | null,
    public rateLimitReset?: number | null
  ) {
    super(message);
    this.name = "EventbriteApiError";
  }
}
