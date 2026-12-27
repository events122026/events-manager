/**
 * POST /api/events  – Create a new event (local + Eventbrite draft + default ticket class + optional logo)
 * GET  /api/events  – List local events
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import * as eventbrite from "@/lib/eventbrite/service";
import {
  createLocalEvent,
  linkEventbriteId,
  listLocalEvents,
  updateLocalEvent,
} from "@/lib/firestore/events";
import type {
  CreateEventbriteEventPayload,
  CreateTicketClassPayload,
} from "@/lib/eventbrite/types";
import { EventbriteApiError } from "@/lib/eventbrite/types";

const ticketClassSchema = z.object({
  name: z.string().min(1).default("General Admission"),
  type: z.enum(["donation", "free", "paid"]).default("donation"),
  quantity_total: z.number().int().positive().default(100),
  price_cents: z.number().int().nonnegative().optional(),
});

const createSchema = z.object({
  title: z.string().min(1).max(250),
  description: z.string().optional(),
  start: z.string().datetime({ offset: true }),
  end: z.string().datetime({ offset: true }),
  timezone: z.string().default("America/Phoenix"),
  currency: z.string().length(3).default("USD"),
  capacity: z.number().int().positive().optional(),
  online_event: z.boolean().optional(),
  online_url: z.string().url().optional(),
  imageData: z.string().optional(), // data URL; uploaded to Eventbrite when present
  venue: z
    .object({
      name: z.string().optional(),
      address: z.string().optional(),
      city: z.string().optional(),
      region: z.string().optional(),
      postalCode: z.string().optional(),
      country: z.string().optional(),
    })
    .optional(),
  ticketClass: ticketClassSchema.optional(),
});

/** Build Eventbrite ticket_class payload. Donation must NOT also set free. */
function buildTicketPayload(tcInput: {
  name: string;
  type: "donation" | "free" | "paid";
  quantity_total: number;
  price_cents?: number;
}): CreateTicketClassPayload {
  const ticket_class: CreateTicketClassPayload["ticket_class"] = {
    name: tcInput.name,
    quantity_total: tcInput.quantity_total,
  };

  if (tcInput.type === "donation") {
    ticket_class.donation = true;
    // Do not set free: true — Eventbrite returns DONATION_AND_FREE
  } else if (tcInput.type === "free") {
    ticket_class.free = true;
  } else if (tcInput.type === "paid" && tcInput.price_cents != null) {
    ticket_class.cost = `USD,${tcInput.price_cents}`;
  } else {
    // Fallback: donation-only (valid for publish)
    ticket_class.donation = true;
  }

  return { ticket_class };
}

export async function GET() {
  try {
    const events = await listLocalEvents();
    return NextResponse.json({ events });
  } catch (err) {
    console.error("[GET /api/events]", err);
    return NextResponse.json(
      { error: "Failed to list events" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Append online URL to description if present
    let descriptionHtml = data.description || "";
    if (data.online_url) {
      const joinLine = `<p>Join online: <a href="${data.online_url}">${data.online_url}</a></p>`;
      descriptionHtml = descriptionHtml
        ? `${descriptionHtml}${joinLine}`
        : joinLine;
    }

    // Optional: upload image to Eventbrite first so we can set logo_id
    let logoId: string | undefined;
    let imageUrl: string | undefined;
    let imageWarning: string | undefined;

    if (data.imageData) {
      try {
        const { buffer, mimeType } = eventbrite.dataUrlToBuffer(data.imageData);
        const media = await eventbrite.uploadEventLogo(buffer, { mimeType });
        logoId = media.id;
        imageUrl = media.url || media.original?.url;
      } catch (imgErr) {
        console.error("[POST /api/events] logo upload failed", imgErr);
        imageWarning =
          imgErr instanceof Error
            ? `Image upload failed: ${imgErr.message}`
            : "Image upload failed";
        // Continue without logo; still store the data URL locally as fallback
      }
    }

    // 1. Create local record first (ticketClasses stored after EB success)
    const local = await createLocalEvent({
      title: data.title,
      description: descriptionHtml || undefined,
      start: data.start,
      end: data.end,
      timezone: data.timezone,
      currency: data.currency,
      capacity: data.capacity,
      venue: data.venue,
      online_event: data.online_event,
      online_url: data.online_url,
      // Prefer not to store large base64 once upload succeeds
      imageData: logoId ? undefined : data.imageData,
      imageId: logoId,
      imageUrl,
      status: "draft",
    });

    // 2. Create draft on Eventbrite
    const ebPayload: CreateEventbriteEventPayload = {
      event: {
        name: { html: data.title },
        description: descriptionHtml ? { html: descriptionHtml } : undefined,
        start: {
          timezone: data.timezone,
          utc: new Date(data.start).toISOString().replace(/\.\d{3}Z$/, "Z"),
        },
        end: {
          timezone: data.timezone,
          utc: new Date(data.end).toISOString().replace(/\.\d{3}Z$/, "Z"),
        },
        currency: data.currency,
        online_event: data.online_event ?? false,
        listed: false,
        shareable: true,
        capacity: data.capacity,
        logo_id: logoId,
      },
    };

    const ebEvent = await eventbrite.createEvent(ebPayload);

    // 3. Create ticket class (default donation if none provided)
    const tcInput = data.ticketClass ?? {
      name: "General Admission",
      type: "donation" as const,
      quantity_total: 100,
    };

    const ticketPayload = buildTicketPayload(tcInput);

    let ticketWarning: string | undefined;
    let createdTicket: Awaited<
      ReturnType<typeof eventbrite.createTicketClass>
    > | null = null;

    try {
      createdTicket = await eventbrite.createTicketClass(
        ebEvent.id,
        ticketPayload
      );
    } catch (ticketErr) {
      console.error("[POST /api/events] ticket class creation failed", ticketErr);
      ticketWarning =
        ticketErr instanceof Error
          ? ticketErr.message
          : "Failed to create default ticket class";
    }

    // 4. Link Eventbrite ID + store ticket class info locally if created
    let updated = await linkEventbriteId(local.id, ebEvent.id, "draft");

    if (createdTicket) {
      updated = await updateLocalEvent(local.id, {
        ticketClasses: [
          {
            name: createdTicket.name,
            quantityTotal: createdTicket.quantity_total,
            cost:
              createdTicket.free || createdTicket.donation
                ? "free"
                : createdTicket.cost?.display,
            type: tcInput.type,
            price_cents: tcInput.price_cents,
          },
        ],
      });
    }

    const warning = [ticketWarning, imageWarning].filter(Boolean).join("; ") || undefined;

    return NextResponse.json(
      {
        event: updated,
        eventbrite: {
          id: ebEvent.id,
          url: ebEvent.url,
          status: ebEvent.status,
        },
        ticketClass: createdTicket
          ? { id: createdTicket.id, name: createdTicket.name }
          : null,
        warning,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/events]", err);

    if (err instanceof EventbriteApiError) {
      return NextResponse.json(
        {
          error: "Eventbrite API error",
          message: err.message,
          status: err.status,
        },
        { status: err.status >= 400 && err.status < 500 ? err.status : 502 }
      );
    }

    return NextResponse.json(
      { error: "Failed to create event" },
      { status: 500 }
    );
  }
}
