/**
 * POST /api/events/:id/sync-from-eventbrite
 * Pull latest published state from Eventbrite for mapped fields
 * (status, name, description, start/end, logo, public URL).
 * Auth same as other event routes.
 */

import { NextRequest, NextResponse } from "next/server";
import * as eventbrite from "@/lib/eventbrite/service";
import { getLocalEvent, updateLocalEvent } from "@/lib/firestore/events";
import { isAdminAuthorized } from "@/lib/auth";
import { EventbriteApiError } from "@/lib/eventbrite/types";
import { mapEventFromEventbrite } from "@/lib/eventbrite/mapping";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const local = await getLocalEvent(id);
    if (!local) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    if (!local.eventbriteId) {
      return NextResponse.json(
        { error: "No Eventbrite ID — cannot sync. Publish the event first." },
        { status: 400 }
      );
    }

    const eb = await eventbrite.getEvent(local.eventbriteId);

    const mapped = mapEventFromEventbrite(eb, local);

    const updated = await updateLocalEvent(id, {
      ...mapped,
      lastSyncedAt: new Date().toISOString(),
    });

    return NextResponse.json({
      event: updated,
      message: "Refreshed from Eventbrite (status, dates, name, and image updated).",
      syncedFields: ["status", "title", "description", "start", "end", "image", "url"],
    });
  } catch (err) {
    console.error(`[POST /api/events/${id}/sync-from-eventbrite]`, err);

    if (err instanceof EventbriteApiError) {
      return NextResponse.json(
        {
          error: "Failed to fetch from Eventbrite",
          message: err.message,
          status: err.status,
        },
        { status: err.status >= 400 && err.status < 500 ? err.status : 502 }
      );
    }

    return NextResponse.json(
      { error: "Failed to sync from Eventbrite" },
      { status: 500 }
    );
  }
}
