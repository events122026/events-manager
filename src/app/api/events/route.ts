/**
 * POST /api/events  – Create a new event (local + Eventbrite draft)
 * GET  /api/events  – List local events
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import * as eventbrite from "@/lib/eventbrite/service";
import {
  createLocalEvent,
  linkEventbriteId,
  listLocalEvents,
} from "@/lib/firestore/events";
import type { CreateEventbriteEventPayload } from "@/lib/eventbrite/types";
import { EventbriteApiError } from "@/lib/eventbrite/types";

const createSchema = z.object({
  title: z.string().min(1).max(250),
  description: z.string().optional(),
  start: z.string().datetime({ offset: true }), // ISO with offset preferred
  end: z.string().datetime({ offset: true }),
  timezone: z.string().default("UTC"),
  currency: z.string().length(3).default("USD"),
  capacity: z.number().int().positive().optional(),
  online_event: z.boolean().optional(),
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
});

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

    // 1. Create local record first
    const local = await createLocalEvent({
      title: data.title,
      description: data.description,
      start: data.start,
      end: data.end,
      timezone: data.timezone,
      currency: data.currency,
      capacity: data.capacity,
      venue: data.venue,
      status: "draft",
    });

    // 2. Create draft on Eventbrite
    const ebPayload: CreateEventbriteEventPayload = {
      event: {
        name: { html: data.title },
        description: data.description
          ? { html: data.description }
          : undefined,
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
      },
    };

    const ebEvent = await eventbrite.createEvent(ebPayload);

    // 3. Link the Eventbrite ID back to local record
    const updated = await linkEventbriteId(local.id, ebEvent.id, "draft");

    return NextResponse.json(
      {
        event: updated,
        eventbrite: {
          id: ebEvent.id,
          url: ebEvent.url,
          status: ebEvent.status,
        },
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
