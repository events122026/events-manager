/**
 * GET /api/eventbrite/lookups
 * Returns categories (with subcategories) and formats for form dropdowns.
 * Auth-gated. Soft-fails with empty arrays if Eventbrite is unavailable.
 */

import { NextRequest, NextResponse } from "next/server";
import * as eventbrite from "@/lib/eventbrite/service";
import { isAdminAuthorized, unauthorizedResponse } from "@/lib/auth";

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) return unauthorizedResponse();

  try {
    const [categories, formats] = await Promise.all([
      eventbrite.listCategories().catch((err) => {
        console.warn("Failed to fetch Eventbrite categories:", err);
        return [];
      }),
      eventbrite.listFormats().catch((err) => {
        console.warn("Failed to fetch Eventbrite formats:", err);
        return [];
      }),
    ]);

    return NextResponse.json({ categories, formats });
  } catch (err) {
    console.error("Lookups endpoint error:", err);
    return NextResponse.json(
      { categories: [], formats: [], error: "Failed to load lookups" },
      { status: 200 } // still 200 so forms degrade gracefully
    );
  }
}
