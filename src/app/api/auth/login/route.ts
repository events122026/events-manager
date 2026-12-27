/**
 * POST /api/auth/login – Set admin_auth cookie if secret matches.
 * Body: { secret: string }
 */

import { NextRequest, NextResponse } from "next/server";
import { config } from "@/lib/config";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const provided = typeof body?.secret === "string" ? body.secret : "";
    const expected = config.admin.apiSecret();

    if (!expected || provided !== expected) {
      return NextResponse.json({ error: "Invalid secret" }, { status: 401 });
    }

    const res = NextResponse.json({ ok: true });
    res.cookies.set("admin_auth", expected, {
      httpOnly: true,
      secure: config.app.nodeEnv === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
