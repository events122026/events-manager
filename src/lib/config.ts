/**
 * Centralized environment / secrets handling.
 * All secrets must come from process.env (never hard-coded).
 * See .env.example for required variables.
 */

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. ` +
        `Copy .env.example to .env.local and fill in the values.`
    );
  }
  return value;
}

function optionalEnv(name: string, fallback = ""): string {
  return process.env[name] ?? fallback;
}

export const config = {
  eventbrite: {
    privateToken: () => requireEnv("EVENTBRITE_PRIVATE_TOKEN"),
    organizationId: () => requireEnv("EVENTBRITE_ORGANIZATION_ID"),
    baseUrl: "https://www.eventbriteapi.com/v3",
    /** Optional shared secret for webhook verification (query param or header). */
    webhookSecret: () => optionalEnv("EVENTBRITE_WEBHOOK_SECRET"),
  },
  hubspot: {
    accessToken: () => optionalEnv("HUBSPOT_ACCESS_TOKEN"),
  },
  resend: {
    apiKey: () => optionalEnv("RESEND_API_KEY"),
  },
  admin: {
    apiSecret: () => optionalEnv("ADMIN_API_SECRET", "dev-secret-change-me"),
  },
  app: {
    nodeEnv: process.env.NODE_ENV ?? "development",
    isDev: process.env.NODE_ENV !== "production",
  },
} as const;
