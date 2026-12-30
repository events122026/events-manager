/**
 * Attendee notification emails for event changes / cancellations.
 * Uses Resend when RESEND_API_KEY is set; otherwise logs the email content.
 * Soft-fails so the calling dashboard action always succeeds.
 */

import { config } from "@/lib/config";
import type { EventbriteAttendee } from "@/lib/eventbrite/types";
import { withRetry } from "@/lib/retry";

export interface NotificationContext {
  eventName: string;
  eventUrl?: string;
  oldStart?: string;
  newStart?: string;
  oldEnd?: string;
  newEnd?: string;
  isCancellation?: boolean;
  cancellationReason?: string;
}

/** Escape special HTML characters. Nullish inputs become empty string. */
export function escapeHtml(s: string | null | undefined): string {
  if (s == null) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildHtml(ctx: NotificationContext, attendeeName: string): string {
  const lines: string[] = [];
  lines.push(`<p>Hi ${escapeHtml(attendeeName || "there")},</p>`);

  if (ctx.isCancellation) {
    lines.push(`<p>The event <strong>${escapeHtml(ctx.eventName)}</strong> has been canceled.</p>`);
    if (ctx.cancellationReason) {
      lines.push(`<p>Reason: ${escapeHtml(ctx.cancellationReason)}</p>`);
    }
    lines.push(`<p>If you purchased a ticket, refund instructions will follow Eventbrite's process or appear on your order page.</p>`);
  } else {
    lines.push(`<p>The event <strong>${escapeHtml(ctx.eventName)}</strong> has been updated.</p>`);
    if (ctx.oldStart && ctx.newStart && ctx.oldStart !== ctx.newStart) {
      lines.push(`<p>Start time changed from <strong>${escapeHtml(ctx.oldStart)}</strong> to <strong>${escapeHtml(ctx.newStart)}</strong>.</p>`);
    }
    if (ctx.oldEnd && ctx.newEnd && ctx.oldEnd !== ctx.newEnd) {
      lines.push(`<p>End time changed from <strong>${escapeHtml(ctx.oldEnd)}</strong> to <strong>${escapeHtml(ctx.newEnd)}</strong>.</p>`);
    }
  }

  if (ctx.eventUrl) {
    // Escape for attribute safety
    lines.push(`<p><a href="${escapeHtml(ctx.eventUrl)}">View the event on Eventbrite</a></p>`);
  }

  lines.push(`<p>Thank you.</p>`);
  return `<!DOCTYPE html><html><body style="font-family:system-ui,sans-serif;line-height:1.5;color:#111">${lines.join("\n")}</body></html>`;
}

async function sendViaResend(
  to: string,
  subject: string,
  html: string
): Promise<boolean> {
  const apiKey = config.resend.apiKey();
  if (!apiKey) return false;

  const from =
    process.env.RESEND_FROM_EMAIL ||
    "Events Manager <onboarding@resend.dev>";

  try {
    return await withRetry(async () => {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject,
          html,
        }),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        console.warn(`[email] Resend failed for ${to}: ${res.status} ${text.slice(0, 200)}`);
        // Throw to allow retry on 5xx/429; return false on client errors
        if (res.status >= 500 || res.status === 429) {
          throw new Error(`Resend ${res.status}`);
        }
        return false;
      }
      return true;
    }, { maxAttempts: 2 });
  } catch (err) {
    console.warn(`[email] Resend error for ${to}`, err);
    return false;
  }
}

/**
 * Notify a list of attendees. Soft-fails per recipient and overall.
 * Returns counts for logging.
 */
export async function notifyAttendees(
  attendees: EventbriteAttendee[],
  ctx: NotificationContext
): Promise<{ sent: number; failed: number; skipped: number }> {
  let sent = 0;
  let failed = 0;
  let skipped = 0;

  const subject = ctx.isCancellation
    ? `Canceled: ${ctx.eventName}`
    : `Update: ${ctx.eventName}`;

  for (const a of attendees) {
    const email = a.profile?.email;
    if (!email) {
      skipped++;
      continue;
    }

    const name = a.profile?.name || a.profile?.first_name || "";
    const html = buildHtml(ctx, name);

    const ok = await sendViaResend(email, subject, html);
    if (ok) {
      sent++;
      console.log(`[email] Sent to ${email} — ${subject}`);
    } else {
      // Fallback: log the content so operators can see what would have been sent
      failed++;
      console.log(`[email] (fallback log) To: ${email}\nSubject: ${subject}\n${html.replace(/<[^>]+>/g, " ").slice(0, 300)}...`);
    }

    // Simple rate-limit courtesy
    await new Promise((r) => setTimeout(r, 100));
  }

  console.log(
    `[email] Notification summary for "${ctx.eventName}": sent=${sent} failed/fallback=${failed} skipped=${skipped}`
  );
  return { sent, failed, skipped };
}
