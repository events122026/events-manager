/**
 * POST /api/events/:id/cancel – Cancel an event on Eventbrite and mark local as canceled
 */

import { NextRequest, NextResponse } from "next/server";
import * as eventbrite from "@/lib/eventbrite/service";
import { getLocalEvent, updateLocalEvent } from "@/lib/firestore/events";
import { EventbriteApiError } from "@/lib/eventbrite/types";
import { isAdminAuthorized } from "@/lib/auth";
import { notifyAttendees } from "@/lib/email/notifications";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(
  req: NextRequest,
  context: RouteContext
) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;

  try {
    const local = await getLocalEvent(id);
    if (!local) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    if (local.status === "canceled" || local.status === "deleted") {
      return NextResponse.json(
        { message: "Event is already canceled or deleted", event: local },
        { status: 200 }
      );
    }

    if (local.eventbriteId) {
      try {
        await eventbrite.cancelEvent(local.eventbriteId);
      } catch (err) {
        console.warn(`[POST /api/events/${id}/cancel] Eventbrite cancel failed`, err);
        // Continue to update local status even if EB cancel fails
      }
    }

    const updated = await updateLocalEvent(id, {
      status: "canceled",
      lastSyncedAt: new Date().toISOString(),
    });

    // Soft-fail attendee notifications
    if (local.eventbriteId) {
      try {
        const attendees = await eventbrite.getAttendees(local.eventbriteId, {
          pageSize: 100,
        });
        let eventUrl: string | undefined;
        try {
          const eb = await eventbrite.getEvent(local.eventbriteId);
          eventUrl = eb.url;
        } catch {
          // ignore — link is optional
        }
        await notifyAttendees(attendees, {
          eventName: local.title,
          eventUrl,
          isCancellation: true,
          cancellationReason: "Canceled via dashboard",
        });
      } catch (notifyErr) {
        console.warn(`[POST /api/events/${id}/cancel] attendee notify failed`, notifyErr);
      }
    }

    return NextResponse.json({
      event: updated,
      message: "Event canceled",
    });
  } catch (err) {
    console.error(`[POST /api/events/${id}/cancel]`, err);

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
      { error: "Failed to cancel event" },
      { status: 500 }
    );
  }
}
