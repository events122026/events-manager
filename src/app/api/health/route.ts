import { NextResponse } from 'next/server';

/**
 * GET /api/health
 * Lightweight readiness check. Reports presence of key env vars (never their values).
 * Public — no auth required so it can be used for basic monitoring / debugging.
 */
export async function GET() {
  const checks = {
    eventbrite: Boolean(process.env.EVENTBRITE_PRIVATE_TOKEN),
    hubspot: Boolean(process.env.HUBSPOT_ACCESS_TOKEN || process.env.HUBSPOT_API_KEY),
    resend: Boolean(process.env.RESEND_API_KEY),
    adminSecret: Boolean(process.env.ADMIN_API_SECRET),
  };

  const ready = checks.eventbrite && checks.adminSecret; // minimal for core dashboard

  return NextResponse.json(
    {
      status: ready ? 'ok' : 'degraded',
      ready,
      checks,
      timestamp: new Date().toISOString(),
    },
    { status: ready ? 200 : 503 }
  );
}
