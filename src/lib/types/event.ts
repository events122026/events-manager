/**
 * Local event model (Firestore)
 * Tracks our internal state + mapping to Eventbrite.
 */

export type EventStatus = "draft" | "live" | "canceled" | "deleted";

export interface LocalEvent {
  id: string; // Firestore document ID
  eventbriteId: string | null;
  status: EventStatus;
  title: string;
  description?: string;
  start: string; // ISO 8601
  end: string; // ISO 8601
  timezone?: string;
  venue?: {
    name?: string;
    address?: string;
    city?: string;
    region?: string;
    postalCode?: string;
    country?: string;
  };
  capacity?: number | null;
  currency?: string;
  online_event?: boolean;
  online_url?: string;
  category_id?: string;
  subcategory_id?: string;
  format_id?: string;
  tags?: string[];
  /** Public Eventbrite event URL after publish / sync */
  eventbriteUrl?: string;
  /** @deprecated Prefer eventbriteImageId after upload; may still hold data URL for preview */
  imageData?: string;
  /** Eventbrite media image id (logo_id) after successful upload */
  eventbriteImageId?: string;
  /** Public or CDN URL for the Eventbrite logo when available */
  imageUrl?: string;
  // Ticket classes are stored as a simple array for now
  ticketClasses?: Array<{
    name: string;
    cost?: string; // e.g. "USD,1000" (Eventbrite format) or free
    quantityTotal?: number;
    type?: "donation" | "free" | "paid";
    price_cents?: number;
  }>;
  lastSyncedAt: string | null; // ISO
  createdAt: string; // ISO
  updatedAt: string; // ISO
  // Future: hubspotDealId, etc.
}

export type CreateLocalEventInput = Omit<
  LocalEvent,
  "id" | "eventbriteId" | "status" | "lastSyncedAt" | "createdAt" | "updatedAt"
> & {
  status?: EventStatus;
};

export type UpdateLocalEventInput = Partial<
  Omit<LocalEvent, "id" | "createdAt">
>;
