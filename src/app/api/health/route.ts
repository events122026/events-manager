import { NextResponse } from 'next/server';

/**
 * GET /api/health
 * Lightweight readiness check. Reports presence of key env vars (never their values).
 * Public — no auth required so it can be used for basic monitoring / debugging.
 */
export async function GET() {
  const checks: Record<string, boolean> = {
    eventbrite: Boolean(process.env.EVENTBRITE_PRIVATE_TOKEN),
    eventbriteOrg: Boolean(process.env.EVENTBRITE_ORGANIZATION_ID),
    hubspot: Boolean(process.env.HUBSPOT_ACCESS_TOKEN || process.env.HUBSPOT_API_KEY),
    resend: Boolean(process.env.RESEND_API_KEY),
    adminSecret: Boolean(process.env.ADMIN_API_SECRET),
    freeOnlyMode: process.env.FREE_ONLY_MODE !== undefined || process.env.NEXT_PUBLIC_FREE_ONLY_MODE !== undefined,
    webhookSecret: Boolean(process.env.EVENTBRITE_WEBHOOK_SECRET), // optional
  };

  // Core readiness: Eventbrite + admin secret are required for the dashboard to function.
  // Others are optional (HubSpot, Resend, webhook secret) or informational (FREE_ONLY_MODE).
  const ok = checks.eventbrite && checks.adminSecret;

  return NextResponse.json(
    {
      ok,
      status: ok ? 'ok' : 'degraded',
      ready: ok,
      checks,
      // version optional / not injected at build time to keep changes minimal
      timestamp: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 }
  );
}
