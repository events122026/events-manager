/**
 * PUT    /api/events/:id  – Update event (local + Eventbrite + optional logo upload)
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
import { isAdminAuthorized } from "@/lib/auth";
import { notifyAttendees } from "@/lib/email/notifications";

const ticketClassSchema = z.object({
  name: z.string().min(1).optional(),
  type: z.enum(["donation", "free", "paid"]).optional(),
  quantity_total: z.number().int().positive().optional(),
  price_cents: z.number().int().nonnegative().optional(),
});

const updateSchema = z
  .object({
    title: z.string().min(1).max(250).optional(),
    description: z.string().optional(),
    start: z.string().datetime({ offset: true }).optional(),
    end: z.string().datetime({ offset: true }).optional(),
    timezone: z.string().optional(),
    currency: z.string().length(3).optional(),
    capacity: z.number().int().positive().nullable().optional(),
    online_event: z.boolean().optional(),
    online_url: z.string().url().optional().or(z.literal("")),
    category_id: z.string().optional(),
    subcategory_id: z.string().optional(),
    format_id: z.string().optional(),
    tags: z.array(z.string()).or(z.string()).optional(),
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
  })
  .refine(
    (data) => {
      if (data.start && data.end) {
        return new Date(data.start) < new Date(data.end);
      }
      return true;
    },
    {
      message: "Start time must be before end time",
      path: ["end"],
    }
  );

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(
  req: NextRequest,
  context: RouteContext
) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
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
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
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

    const scheduleChanged =
      (data.start && data.start !== local.start) ||
      (data.end && data.end !== local.end);

    // Upload new image if provided
    let logoId: string | undefined;
    let imageUrl: string | undefined;
    let imageUploadWarning: string | undefined;

    if (data.imageData) {
      try {
        const { buffer, mimeType } = eventbrite.dataUrlToBuffer(data.imageData);
        const media = await eventbrite.uploadEventLogo(buffer, {
          mimeType,
          filename: mimeType.includes("png") ? "event-logo.png" : "event-logo.jpg",
        });
        logoId = media.id;
        imageUrl = media.url || media.original?.url;
      } catch (imgErr) {
        console.error(`[PUT /api/events/${id}] image upload failed`, imgErr);
        imageUploadWarning =
          imgErr instanceof Error
            ? imgErr.message
            : "Failed to upload image to Eventbrite";
      }
    }

    // Prepare local updates
    const localUpdates: Parameters<typeof updateLocalEvent>[1] = {
      title: data.title,
      description: data.description,
      start: data.start,
      end: data.end,
      timezone: data.timezone,
      currency: data.currency,
      capacity: data.capacity ?? undefined,
      online_event: data.online_event,
      online_url: data.online_url || undefined,
      category_id: data.category_id,
      subcategory_id: data.subcategory_id,
      format_id: data.format_id,
      tags: Array.isArray(data.tags) ? data.tags : data.tags ? data.tags.split(',').map(t => t.trim()).filter(Boolean) : undefined,
      venue: data.venue,
      lastSyncedAt: new Date().toISOString(),
    };

    if (logoId) {
      localUpdates.eventbriteImageId = logoId;
      localUpdates.imageUrl = imageUrl;
      // Clear large data URL once uploaded successfully
      localUpdates.imageData = undefined;
    } else if (data.imageData !== undefined && !logoId) {
      // Upload failed or not attempted — keep prior behavior only if needed
      localUpdates.imageData = data.imageData;
    }

    let ticketNote: string | undefined;
    if (data.ticketClass) {
      const existing = local.ticketClasses?.[0];
      const tc = data.ticketClass;
      localUpdates.ticketClasses = [
        {
          name: tc.name || existing?.name || "General Admission",
          quantityTotal: tc.quantity_total ?? existing?.quantityTotal,
          type: tc.type || existing?.type,
          price_cents: tc.price_cents ?? existing?.price_cents,
          cost:
            tc.type === "paid" && tc.price_cents != null
              ? `USD,${tc.price_cents}`
              : "free",
        },
      ];
      ticketNote =
        "Ticket class changes stored locally. Eventbrite ticket class updates have constraints and were not pushed to avoid failures.";
      console.log(`[PUT /api/events/${id}] ${ticketNote}`);
    }

    // Update local record first
    const updatedLocal = await updateLocalEvent(id, localUpdates);

    // If we have an Eventbrite ID, push the event-level update (not tickets)
    if (local.eventbriteId) {
      const ebPayload: UpdateEventbriteEventPayload = {
        event: {},
      };

      if (data.title) ebPayload.event.name = { html: data.title };
      if (data.description !== undefined)
        ebPayload.event.description = { html: data.description };
      if (data.start && (data.timezone || local.timezone)) {
        ebPayload.event.start = {
          timezone: data.timezone ?? local.timezone ?? "UTC",
          utc: new Date(data.start).toISOString().replace(/\.\d{3}Z$/, "Z"),
        };
      }
      if (data.end && (data.timezone || local.timezone)) {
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
      if (data.category_id !== undefined)
        ebPayload.event.category_id = data.category_id || null;
      if (data.subcategory_id !== undefined)
        ebPayload.event.subcategory_id = data.subcategory_id || null;
      if (data.format_id !== undefined)
        ebPayload.event.format_id = data.format_id || null;
      if (logoId) ebPayload.event.logo_id = logoId;

      // Only call if we have something to update
      if (Object.keys(ebPayload.event).length > 0) {
        await eventbrite.updateEvent(local.eventbriteId, ebPayload);
      }
    }

    // Soft-fail attendee notifications on schedule change
    if (scheduleChanged && local.eventbriteId) {
      try {
        const attendees = await eventbrite.getAttendees(local.eventbriteId, {
          pageSize: 100,
        });
        let eventUrl: string | undefined;
        try {
          const eb = await eventbrite.getEvent(local.eventbriteId);
          eventUrl = eb.url;
        } catch {
          // ignore
        }
        await notifyAttendees(attendees, {
          eventName: data.title || local.title,
          eventUrl,
          oldStart: local.start,
          newStart: data.start || local.start,
          oldEnd: local.end,
          newEnd: data.end || local.end,
          isCancellation: false,
        });
      } catch (notifyErr) {
        console.warn(`[PUT /api/events/${id}] attendee notify failed`, notifyErr);
      }
    }

    const notes = [ticketNote, imageUploadWarning].filter(Boolean);

    return NextResponse.json({
      event: updatedLocal,
      note: notes.length ? notes.join("; ") : undefined,
    });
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

        // Soft-fail notify on cancel-via-delete
        try {
          const attendees = await eventbrite.getAttendees(local.eventbriteId, {
            pageSize: 100,
          });
          let eventUrl: string | undefined;
          try {
            const eb = await eventbrite.getEvent(local.eventbriteId);
            eventUrl = eb.url;
          } catch {
            // ignore
          }
          await notifyAttendees(attendees, {
            eventName: local.title,
            eventUrl,
            isCancellation: true,
            cancellationReason: "Deleted / canceled via dashboard",
          });
        } catch (notifyErr) {
          console.warn(`[DELETE /api/events/${id}] attendee notify failed`, notifyErr);
        }

        return NextResponse.json({
          message:
            "Event canceled on Eventbrite (delete blocked – likely free orders). Local status set to canceled.",
          event: await getLocalEvent(id),
        });
      }
    }

    // Soft-fail notify before local mark deleted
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
          // ignore
        }
        await notifyAttendees(attendees, {
          eventName: local.title,
          eventUrl,
          isCancellation: true,
          cancellationReason: "Deleted via dashboard",
        });
      } catch (notifyErr) {
        console.warn(`[DELETE /api/events/${id}] attendee notify failed`, notifyErr);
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
