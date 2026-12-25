/**
 * PUT    /api/events/:id  – Update event (local + Eventbrite)
 * DELETE /api/events/:id  – Cancel then delete (or mark deleted)
 * GET    /api/events/:id  – Get single local event
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import * as eventbrite from "@/lib/eventbrite/service";
import {
  getLocalEvent,
  updateLocalEvent,
  markEventDeleted,
} from "@/lib/firestore/events";
import type { UpdateEventbriteEventPayload } from "@/lib/eventbrite/types";
import { EventbriteApiError } from "@/lib/eventbrite/types";

const updateSchema = z.object({
  title: z.string().min(1).max(250).optional(),
  description: z.string().optional(),
  start: z.string().datetime({ offset: true }).optional(),
  end: z.string().datetime({ offset: true }).optional(),
  timezone: z.string().optional(),
  currency: z.string().length(3).optional(),
  capacity: z.number().int().positive().nullable().optional(),
  online_event: z.boolean().optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(
  _req: NextRequest,
  context: RouteContext
) {
  const { id } = await context.params;
  try {
    const event = await getLocalEvent(id);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    return NextResponse.json({ event });
  } catch (err) {
    console.error(`[GET /api/events/${id}]`, err);
    return NextResponse.json({ error: "Failed to fetch event" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: RouteContext
) {
  const { id } = await context.params;

  try {
    const local = await getLocalEvent(id);
    if (!local) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Update local record first
    const updatedLocal = await updateLocalEvent(id, {
      title: data.title,
      description: data.description,
      start: data.start,
      end: data.end,
      timezone: data.timezone,
      currency: data.currency,
      capacity: data.capacity ?? undefined,
      lastSyncedAt: new Date().toISOString(),
    });

    // If we have an Eventbrite ID, push the update
    if (local.eventbriteId) {
      const ebPayload: UpdateEventbriteEventPayload = {
        event: {},
      };

      if (data.title) ebPayload.event.name = { html: data.title };
      if (data.description !== undefined)
        ebPayload.event.description = { html: data.description };
      if (data.start && data.timezone) {
        ebPayload.event.start = {
          timezone: data.timezone ?? local.timezone ?? "UTC",
          utc: new Date(data.start).toISOString().replace(/\.\d{3}Z$/, "Z"),
        };
      }
      if (data.end && data.timezone) {
        ebPayload.event.end = {
          timezone: data.timezone ?? local.timezone ?? "UTC",
          utc: new Date(data.end).toISOString().replace(/\.\d{3}Z$/, "Z"),
        };
      }
      if (data.currency) ebPayload.event.currency = data.currency;
      if (data.capacity !== undefined)
        ebPayload.event.capacity = data.capacity ?? undefined;
      if (data.online_event !== undefined)
        ebPayload.event.online_event = data.online_event;

      await eventbrite.updateEvent(local.eventbriteId, ebPayload);
    }

    return NextResponse.json({ event: updatedLocal });
  } catch (err) {
    console.error(`[PUT /api/events/${id}]`, err);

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

    return NextResponse.json({ error: "Failed to update event" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: RouteContext
) {
  const { id } = await context.params;

  try {
    const local = await getLocalEvent(id);
    if (!local) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    if (local.eventbriteId) {
      try {
        // Prefer cancel first (safer), then attempt delete
        await eventbrite.cancelEvent(local.eventbriteId);
      } catch (cancelErr) {
        console.warn("Cancel failed, attempting delete anyway", cancelErr);
      }

      try {
        await eventbrite.deleteEvent(local.eventbriteId);
      } catch (deleteErr) {
        // Eventbrite often blocks delete when free orders exist.
        // We still mark our local record as deleted/canceled.
        console.warn(
          "Eventbrite delete failed (common with free orders). Marking local as canceled.",
          deleteErr
        );
        await updateLocalEvent(id, {
          status: "canceled",
          lastSyncedAt: new Date().toISOString(),
        });
        return NextResponse.json({
          message:
            "Event canceled on Eventbrite (delete blocked – likely free orders). Local status set to canceled.",
          event: await getLocalEvent(id),
        });
      }
    }

    await markEventDeleted(id);

    return NextResponse.json({ message: "Event deleted", id });
  } catch (err) {
    console.error(`[DELETE /api/events/${id}]`, err);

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

    return NextResponse.json({ error: "Failed to delete event" }, { status: 500 });
  }
}
