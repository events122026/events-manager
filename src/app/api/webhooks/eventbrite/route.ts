/**
 * POST /api/webhooks/eventbrite
 * Receives Eventbrite webhook payloads (thin format: api_url + config.action).
 *
 * Supported actions: order.placed, attendee.updated (and similar).
 * On relevant events: fetch full resource, then upsert HubSpot Contact.
 *
 * Signature verification: Eventbrite public docs do not clearly document a
 * webhook signature header or algorithm. Optional shared secret is supported
 * via query param `?secret=...` or header `X-Webhook-Secret` when
 * EVENTBRITE_WEBHOOK_SECRET is set. Otherwise the endpoint remains open
 * (with a logged warning). IP allowlisting is recommended in production.
 *
 * Docs: https://www.eventbrite.com/platform/docs/webhooks
 */

import { NextRequest, NextResponse } from "next/server";
import { eventbriteFetch } from "@/lib/eventbrite/client";
import * as hubspot from "@/lib/hubspot/service";
import { config } from "@/lib/config";
import type {
  EventbriteOrder,
  EventbriteAttendee,
  EventbriteEvent,
} from "@/lib/eventbrite/types";

interface WebhookPayload {
  api_url?: string;
  config?: {
    action?: string;
    endpoint_url?: string;
    user_id?: string;
    webhook_id?: string;
  };
}

export async function POST(req: NextRequest) {
  try {
    // Optional shared-secret verification
    const expectedSecret = config.eventbrite.webhookSecret();
    if (expectedSecret) {
      const url = new URL(req.url);
      const querySecret = url.searchParams.get("secret");
      const headerSecret = req.headers.get("x-webhook-secret");
      const provided = querySecret || headerSecret;
      if (provided !== expectedSecret) {
        console.warn("[webhook/eventbrite] rejected — invalid or missing shared secret");
        return NextResponse.json(
          { ok: false, error: "Unauthorized" },
          { status: 401 }
        );
      }
    } else {
      console.warn(
        "[webhook/eventbrite] EVENTBRITE_WEBHOOK_SECRET not set — endpoint is open. Set the secret and pass it as ?secret= or X-Webhook-Secret header."
      );
    }

    const payload = (await req.json()) as WebhookPayload;
    const action = payload.config?.action || "unknown";
    const apiUrl = payload.api_url;

    console.log("[webhook/eventbrite] received", { action, apiUrl });

    if (!apiUrl) {
      return NextResponse.json(
        { ok: true, skipped: "no api_url" },
        { status: 200 }
      );
    }

    // Extract relative path for our client (api_url is absolute)
    const urlObj = new URL(apiUrl);
    const path = urlObj.pathname.replace(/^\/v3/, "") + urlObj.search;

    if (action.startsWith("order.")) {
      await handleOrder(path, action);
    } else if (action.startsWith("attendee.")) {
      await handleAttendee(path, action);
    } else if (action.startsWith("event.")) {
      // Log only for now; can extend later
      console.log("[webhook/eventbrite] event action (logged only)", action);
    } else {
      console.log("[webhook/eventbrite] unhandled action", action);
    }

    return NextResponse.json({ ok: true, action }, { status: 200 });
  } catch (err) {
    console.error("[webhook/eventbrite] error", err);
    // Always 200 so Eventbrite does not retry aggressively on our bugs
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "unknown" },
      { status: 200 }
    );
  }
}

async function handleOrder(path: string, action: string) {
  const order = await eventbriteFetch<EventbriteOrder>(path);
  if (!order.email) {
    console.warn("[webhook] order missing email", order.id);
    return;
  }

  let eventName = "";
  if (order.event_id) {
    try {
      const evt = await eventbriteFetch<EventbriteEvent>(
        `/events/${order.event_id}/`
      );
      eventName = evt.name?.text || evt.name?.html || "";
    } catch {
      // non-fatal
    }
  }

  const result = await hubspot.upsertContactByEmail({
    email: order.email,
    firstname: order.name?.split(" ")[0],
    lastname: order.name?.split(" ").slice(1).join(" ") || undefined,
    eventbrite_event_id: order.event_id,
    event_name: eventName || undefined,
    order_id: order.id,
    registration_date: order.created,
  });

  console.log("[webhook] HubSpot upsert from order", {
    action,
    orderId: order.id,
    contactId: result.contact.id,
    isNew: result.isNew,
  });

  // Optional: could store hubspotContactId on a local attendee record later
}

async function handleAttendee(path: string, action: string) {
  const attendee = await eventbriteFetch<EventbriteAttendee>(path);
  const email = attendee.profile?.email;
  if (!email) {
    console.warn("[webhook] attendee missing email", attendee.id);
    return;
  }

  let eventName = "";
  if (attendee.event_id) {
    try {
      const evt = await eventbriteFetch<EventbriteEvent>(
        `/events/${attendee.event_id}/`
      );
      eventName = evt.name?.text || evt.name?.html || "";
    } catch {
      // non-fatal
    }
  }

  const result = await hubspot.upsertContactByEmail({
    email,
    firstname: attendee.profile.first_name,
    lastname: attendee.profile.last_name,
    eventbrite_event_id: attendee.event_id,
    event_name: eventName || undefined,
    ticket_type: attendee.ticket_class_name,
    order_id: attendee.order_id,
    registration_date: attendee.created,
  });

  console.log("[webhook] HubSpot upsert from attendee", {
    action,
    attendeeId: attendee.id,
    contactId: result.contact.id,
    isNew: result.isNew,
  });
}
