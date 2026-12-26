/**
 * POST /api/events/:id/publish – Publish a draft event on Eventbrite
 * Ensures at least one ticket class exists (Eventbrite requires it).
 */

import { NextRequest, NextResponse } from "next/server";
import * as eventbrite from "@/lib/eventbrite/service";
import { getLocalEvent, updateLocalEvent } from "@/lib/firestore/events";
import type { CreateTicketClassPayload } from "@/lib/eventbrite/types";
import { EventbriteApiError } from "@/lib/eventbrite/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(
  _req: NextRequest,
  context: RouteContext
) {
  const { id } = await context.params;

  try {
    const local = await getLocalEvent(id);
    if (!local) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    if (!local.eventbriteId) {
      return NextResponse.json(
        {
          error:
            "Event has no Eventbrite ID. Create a new event (or fix org credentials) so it is pushed to Eventbrite first.",
        },
        { status: 400 }
      );
    }

    if (local.status === "live") {
      return NextResponse.json(
        { message: "Event is already live", event: local },
        { status: 200 }
      );
    }

    // Eventbrite requires at least one ticket class before publish
    let ticketNote: string | undefined;
    try {
      const existing = await eventbrite.listTicketClasses(local.eventbriteId);
      if (existing.length === 0) {
        const tc = local.ticketClasses?.[0];
        const payload: CreateTicketClassPayload = {
          ticket_class: {
            name: tc?.name || "General Admission",
            quantity_total: tc?.quantityTotal ?? 100,
          },
        };

        const type = tc?.type ?? "donation";
        if (type === "donation") {
          payload.ticket_class.donation = true;
          payload.ticket_class.free = true;
        } else if (type === "free") {
          payload.ticket_class.free = true;
        } else if (type === "paid" && tc?.price_cents != null) {
          payload.ticket_class.cost = `USD,${tc.price_cents}`;
        } else {
          // Safe default so publish can succeed
          payload.ticket_class.donation = true;
          payload.ticket_class.free = true;
        }

        const created = await eventbrite.createTicketClass(
          local.eventbriteId,
          payload
        );
        ticketNote = `Created missing ticket class "${created.name}" on Eventbrite before publish.`;
        console.log(`[POST /api/events/${id}/publish] ${ticketNote}`);

        // Keep local in sync if we had no ticket metadata
        if (!local.ticketClasses?.length) {
          await updateLocalEvent(id, {
            ticketClasses: [
              {
                name: created.name,
                quantityTotal: created.quantity_total,
                type: type === "paid" ? "paid" : type,
                cost:
                  created.free || created.donation
                    ? "free"
                    : created.cost?.display,
              },
            ],
          });
        }
      }
    } catch (ticketErr) {
      console.error(
        `[POST /api/events/${id}/publish] ticket ensure failed`,
        ticketErr
      );
      const msg =
        ticketErr instanceof Error ? ticketErr.message : "Unknown ticket error";
      return NextResponse.json(
        {
          error:
            "Cannot publish: Eventbrite requires tickets, and creating a ticket class failed.",
          message: msg,
        },
        { status: 400 }
      );
    }

    const ebEvent = await eventbrite.publishEvent(local.eventbriteId);

    const updated = await updateLocalEvent(id, {
      status: "live",
      lastSyncedAt: new Date().toISOString(),
    });

    return NextResponse.json({
      event: updated,
      eventbrite: {
        id: ebEvent.id,
        url: ebEvent.url,
        status: ebEvent.status,
      },
      note: ticketNote,
    });
  } catch (err) {
    console.error(`[POST /api/events/${id}/publish]`, err);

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
      { error: "Failed to publish event" },
      { status: 500 }
    );
  }
}
