/**
 * POST /api/events/:id/publish – Publish a draft event on Eventbrite
 */

import { NextRequest, NextResponse } from "next/server";
import * as eventbrite from "@/lib/eventbrite/service";
import { getLocalEvent, updateLocalEvent } from "@/lib/firestore/events";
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
        { error: "Event has no Eventbrite ID – create it first" },
        { status: 400 }
      );
    }

    if (local.status === "live") {
      return NextResponse.json(
        { message: "Event is already live", event: local },
        { status: 200 }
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
