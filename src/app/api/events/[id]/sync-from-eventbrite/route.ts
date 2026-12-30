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
import type { EventStatus } from "@/lib/types/event";

type RouteContext = { params: Promise<{ id: string }> };

function mapStatus(ebStatus?: string): EventStatus {
  const s = (ebStatus || "").toLowerCase();
  if (s === "live" || s === "started" || s === "ended" || s === "completed") return "live";
  if (s === "canceled" || s === "cancelled") return "canceled";
  if (s === "draft") return "draft";
  // Fallback: treat unknown as live if it was published, else draft
  return s ? "live" : "draft";
}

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

    const status = mapStatus(eb.status);
    const title = eb.name?.text || eb.name?.html || local.title;
    const description = eb.description?.text || eb.description?.html || local.description;
    const start = eb.start?.utc || eb.start?.local || local.start;
    const end = eb.end?.utc || eb.end?.local || local.end;
    const timezone = eb.start?.timezone || local.timezone;

    const logoId = eb.logo_id || eb.logo?.id || local.eventbriteImageId;
    const imageUrl = eb.logo?.url || eb.logo?.original?.url || local.imageUrl;
    const eventbriteUrl = eb.url || local.eventbriteUrl;

    const updated = await updateLocalEvent(id, {
      status,
      title,
      description,
      start,
      end,
      timezone,
      eventbriteImageId: logoId,
      imageUrl,
      eventbriteUrl,
      lastSyncedAt: new Date().toISOString(),
    });

    return NextResponse.json({
      event: updated,
      message: "Refreshed from Eventbrite",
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
