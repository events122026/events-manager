/**
 * Attendee notification emails (Phase 2D).
 *
 * Fetches attendees from Eventbrite and sends transactional emails on
 * event change or cancellation. Uses Resend when RESEND_API_KEY is set;
 * otherwise logs the HTML content (soft-fail so dashboard actions succeed).
 *
 * Rate-limit / error aware: failures are logged and do not throw to the caller.
 */

import { config } from "@/lib/config";
import * as eventbrite from "@/lib/eventbrite/service";
import type { EventbriteAttendee } from "@/lib/eventbrite/types";

const RESEND_API = "https://api.resend.com/emails";

export interface NotificationContext {
  eventTitle: string;
  eventUrl?: string;
  oldStart?: string;
  newStart?: string;
  oldEnd?: string;
  newEnd?: string;
  timezone?: string;
  reason?: string;
  isCancel: boolean;
}

/**
 * Fetch all attendees for an event (simple pagination).
 */
export async function getAllAttendees(eventId: string): Promise<EventbriteAttendee[]> {
  const all: EventbriteAttendee[] = [];
  let page = 1;
  const pageSize = 50;
  let hasMore = true;

  while (hasMore && page <= 20) {
    // safety cap
    try {
      const batch = await eventbrite.getAttendees(eventId, { page, pageSize });
      all.push(...batch);
      hasMore = batch.length === pageSize;
      page += 1;
    } catch (err) {
      console.error(`[email] failed to fetch attendees page ${page}`, err);
      break;
    }
  }

  return all;
}

function buildEmailHtml(ctx: NotificationContext, attendeeName?: string): string {
  const greeting = attendeeName ? `Hi ${attendeeName},` : "Hello,";
  const title = ctx.eventTitle || "your event";

  let body = `<p>${greeting}</p>\n`;

  if (ctx.isCancel) {
    body += `<p>The event <strong>${escapeHtml(title)}</strong> has been <strong>canceled</strong>.</p>\n`;
    if (ctx.reason) {
      body += `<p><strong>Reason:</strong> ${escapeHtml(ctx.reason)}</p>\n`;
    }
    body += `<p>If you purchased a ticket, please check Eventbrite for refund status or contact the organizer.</p>\n`;
  } else {
    body += `<p>The event <strong>${escapeHtml(title)}</strong> has been updated.</p>\n`;
    if (ctx.oldStart && ctx.newStart && ctx.oldStart !== ctx.newStart) {
      body += `<p><strong>Date/time change:</strong><br/>
        Old: ${escapeHtml(ctx.oldStart)}${ctx.timezone ? ` (${escapeHtml(ctx.timezone)})` : ""}<br/>
        New: ${escapeHtml(ctx.newStart)}${ctx.timezone ? ` (${escapeHtml(ctx.timezone)})` : ""}</p>\n`;
    } else if (ctx.newStart) {
      body += `<p><strong>Start:</strong> ${escapeHtml(ctx.newStart)}${ctx.timezone ? ` (${escapeHtml(ctx.timezone)})` : ""}</p>\n`;
    }
    body += `<p>Please review the updated details on Eventbrite.</p>\n`;
  }

  if (ctx.eventUrl) {
    body += `<p><a href="${escapeHtml(ctx.eventUrl)}">View event on Eventbrite</a></p>\n`;
  }

  body += `<p style="color:#666;font-size:12px;margin-top:24px">This is an automated notification from the event manager.</p>`;

  return `<!DOCTYPE html><html><body style="font-family:system-ui,sans-serif;line-height:1.5;color:#111">${body}</body></html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, """);
}

/**
 * Send (or log) notification emails to all attendees of an event.
 * Soft-fails: never throws. Returns counts for logging.
 */
export async function notifyAttendees(
  eventbriteEventId: string,
  ctx: NotificationContext
): Promise<{ sent: number; logged: number; failed: number }> {
  const result = { sent: 0, logged: 0, failed: 0 };

  if (!eventbriteEventId) {
    console.log("[email] no Eventbrite ID, skipping notifications");
    return result;
  }

  let attendees: EventbriteAttendee[] = [];
  try {
    attendees = await getAllAttendees(eventbriteEventId);
  } catch (err) {
    console.error("[email] failed to load attendees", err);
    return result;
  }

  if (attendees.length === 0) {
    console.log("[email] no attendees to notify");
    return result;
  }

  const apiKey = config.resend.apiKey();
  const from =
    process.env.RESEND_FROM_EMAIL ||
    "Events Manager <onboarding@resend.dev>";

  for (const a of attendees) {
    const email = a.profile?.email;
    if (!email) continue;

    const name = a.profile.name || [a.profile.first_name, a.profile.last_name].filter(Boolean).join(" ") || undefined;
    const html = buildEmailHtml(ctx, name);
    const subject = ctx.isCancel
      ? `Canceled: ${ctx.eventTitle}`
      : `Update: ${ctx.eventTitle}`;

    if (!apiKey) {
      console.log("[email] (no RESEND_API_KEY) would send", {
        to: email,
        subject,
        htmlPreview: html.slice(0, 200),
      });
      result.logged += 1;
      continue;
    }

    try {
      const res = await fetch(RESEND_API, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [email],
          subject,
          html,
        }),
      });

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        console.error("[email] Resend error", res.status, body.slice(0, 300));
        result.failed += 1;
      } else {
        result.sent += 1;
      }
    } catch (err) {
      console.error("[email] send failed for", email, err);
      result.failed += 1;
    }
  }

  console.log("[email] notification summary", {
    eventId: eventbriteEventId,
    isCancel: ctx.isCancel,
    ...result,
    total: attendees.length,
  });

  return result;
}
