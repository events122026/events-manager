/**
 * Attendee notification emails for event changes / cancellations.
 * Uses Resend when RESEND_API_KEY is set; otherwise logs the email content.
 * Soft-fails so the calling dashboard action always succeeds.
 */

import { config } from "@/lib/config";
import type { EventbriteAttendee } from "@/lib/eventbrite/types";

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

function buildHtml(ctx: NotificationContext, attendeeName: string): string {
  const lines: string[] = [];
  lines.push(`<p>Hi ${attendeeName || "there"},</p>`);

  if (ctx.isCancellation) {
    lines.push(`<p>The event <strong>${ctx.eventName}</strong> has been canceled.</p>`);
    if (ctx.cancellationReason) {
      lines.push(`<p>Reason: ${ctx.cancellationReason}</p>`);
    }
    lines.push(`<p>If you purchased a ticket, refund instructions will follow Eventbrite's process or appear on your order page.</p>`);
  } else {
    lines.push(`<p>The event <strong>${ctx.eventName}</strong> has been updated.</p>`);
    if (ctx.oldStart && ctx.newStart && ctx.oldStart !== ctx.newStart) {
      lines.push(`<p>Start time changed from <strong>${ctx.oldStart}</strong> to <strong>${ctx.newStart}</strong>.</p>`);
    }
    if (ctx.oldEnd && ctx.newEnd && ctx.oldEnd !== ctx.newEnd) {
      lines.push(`<p>End time changed from <strong>${ctx.oldEnd}</strong> to <strong>${ctx.newEnd}</strong>.</p>`);
    }
  }

  if (ctx.eventUrl) {
    lines.push(`<p><a href="${ctx.eventUrl}">View the event on Eventbrite</a></p>`);
  }

  lines.push(`<p>Thank you.</p>`);
  return lines.join("\n");
}

async function sendViaResend(
  to: string,
  subject: string,
  html: string
): Promise<boolean> {
  const apiKey = config.resend.apiKey();
  if (!apiKey) return false;

  const from = process.env.RESEND_FROM_EMAIL || "events@example.com";

  try {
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
      return false;
    }
    return true;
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
