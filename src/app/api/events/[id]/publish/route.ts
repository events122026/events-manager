/**
 * POST /api/events/:id/publish – Publish a draft event on Eventbrite
 * Ensures at least one ticket class exists (Eventbrite requires it).
 */

import { NextRequest, NextResponse } from "next/server";
import * as eventbrite from "@/lib/eventbrite/service";
import { getLocalEvent, updateLocalEvent } from "@/lib/firestore/events";
import type { CreateTicketClassPayload } from "@/lib/eventbrite/types";
import { EventbriteApiError } from "@/lib/eventbrite/types";
import { isAdminAuthorized } from "@/lib/auth";

type RouteContext = { params: Promise<{ id: string }> };

/** Build Eventbrite ticket_class payload. Donation must NOT also set free.
 * Respects FREE_ONLY_MODE (default true) — forces free when enabled.
 */
function isFreeOnlyMode(): boolean {
  const val = process.env.FREE_ONLY_MODE ?? process.env.NEXT_PUBLIC_FREE_ONLY_MODE;
  return val !== "false" && val !== "0";
}

function buildTicketPayload(tc: {
  name?: string;
  type?: "donation" | "free" | "paid";
  quantityTotal?: number;
  price_cents?: number;
} | undefined): CreateTicketClassPayload {
  const freeOnly = isFreeOnlyMode();
  const type = freeOnly ? "free" : (tc?.type ?? "donation");
  const ticket_class: CreateTicketClassPayload["ticket_class"] = {
    name: tc?.name || "General Admission",
    quantity_total: tc?.quantityTotal ?? 100,
  };

  if (freeOnly || type === "free") {
    ticket_class.free = true;
  } else if (type === "donation") {
    ticket_class.donation = true;
    // Do not set free: true — Eventbrite returns DONATION_AND_FREE
  } else if (type === "paid" && tc?.price_cents != null) {
    ticket_class.cost = `USD,${tc.price_cents}`;
  } else {
    ticket_class.donation = true;
  }

  return { ticket_class };
}

export async function POST(
  req: NextRequest,
  context: RouteContext
) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;

  let local: Awaited<ReturnType<typeof getLocalEvent>> | null = null;

  try {
    local = await getLocalEvent(id);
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
        const payload = buildTicketPayload(local.ticketClasses?.[0]);
        const created = await eventbrite.createTicketClass(
          local.eventbriteId,
          payload
        );
        ticketNote = `Created missing ticket class "${created.name}" on Eventbrite before publish.`;
        console.log(`[POST /api/events/${id}/publish] ${ticketNote}`);

        if (!local.ticketClasses?.length) {
          await updateLocalEvent(id, {
            ticketClasses: [
              {
                name: created.name,
                quantityTotal: created.quantity_total,
                type: created.donation
                  ? "donation"
                  : created.free
                    ? "free"
                    : "paid",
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
    console.error(`[POST /api/events/${id}/publish] Eventbrite error for event ${id} (ebId: ${local?.eventbriteId || 'none'})`, {
      message: err instanceof Error ? err.message : String(err),
      status: err instanceof EventbriteApiError ? err.status : undefined,
    });

    if (err instanceof EventbriteApiError) {
      const isTaxError =
        err.message.includes("EVENT_TAX_SETTINGS_MISSING") ||
        err.message.includes("event.tax_settings");

      if (isTaxError && local?.eventbriteId) {
        const manageUrl = `https://www.eventbrite.com/manage/events/${local.eventbriteId}/`;
        return NextResponse.json(
          {
            error: "Tax Settings Required",
            message:
              "Eventbrite requires Tax Settings to be completed for this event before it can be published. Please open the event in the Eventbrite dashboard → Payments & Tax → Tax Settings, complete the questions, then try Publish again.",
            manageUrl,
            details: err.message,
            status: err.status,
          },
          { status: 400 }
        );
      }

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
