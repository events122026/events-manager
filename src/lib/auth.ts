/**
 * Lightweight admin auth gate.
 * Checks Authorization: Bearer <ADMIN_API_SECRET> or admin_auth cookie.
 * In development with the default secret, requests are allowed for convenience.
 */

import { NextRequest } from "next/server";
import { config } from "./config";

export function isAdminAuthorized(req: NextRequest): boolean {
  const secret = config.admin.apiSecret();
  if (!secret) return true;

  const authHeader = req.headers.get("authorization");
  if (authHeader === `Bearer ${secret}`) return true;

  const cookie = req.cookies.get("admin_auth")?.value;
  if (cookie === secret) return true;

  // Soft bypass only for the documented default in non-production
  if (config.app.isDev && secret === "dev-secret-change-me") {
    return true;
  }

  return false;
}

export function unauthorizedResponse() {
  return new Response(JSON.stringify({ error: "Unauthorized" }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
}
