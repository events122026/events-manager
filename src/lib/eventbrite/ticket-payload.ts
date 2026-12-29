/**
 * Pure helpers for building Eventbrite ticket_class payloads.
 * Respects FREE_ONLY_MODE / NEXT_PUBLIC_FREE_ONLY_MODE (default true):
 * when enabled, forces free=true and skips donation/paid paths.
 *
 * Used by create and publish routes. Easy to unit-test.
 */

import type { CreateTicketClassPayload } from "./types";

export function isFreeOnlyMode(): boolean {
  const val = process.env.FREE_ONLY_MODE ?? process.env.NEXT_PUBLIC_FREE_ONLY_MODE;
  return val !== "false" && val !== "0";
}

export type TicketInput = {
  name?: string;
  type?: "donation" | "free" | "paid";
  quantity_total?: number;
  quantityTotal?: number;
  price_cents?: number;
};

/**
 * Build Eventbrite ticket_class payload.
 * - FREE_ONLY_MODE true (default): always free=true.
 * - Otherwise: donation / free / paid according to type (paid needs price_cents).
 * - Missing type or invalid paid falls back to donation (when free-only is off).
 * - Empty / missing name → "General Admission".
 * - Missing quantity → 100.
 */
export function buildTicketPayload(tc?: TicketInput | null): CreateTicketClassPayload {
  const freeOnly = isFreeOnlyMode();
  const name = (tc?.name && tc.name.trim()) || "General Admission";
  const quantity = tc?.quantity_total ?? tc?.quantityTotal ?? 100;
  const type = freeOnly ? "free" : (tc?.type ?? "donation");

  const ticket_class: CreateTicketClassPayload["ticket_class"] = {
    name,
    quantity_total: quantity,
  };

  if (freeOnly || type === "free") {
    ticket_class.free = true;
  } else if (type === "donation") {
    ticket_class.donation = true;
    // Do not set free: true — Eventbrite returns DONATION_AND_FREE
  } else if (type === "paid" && tc?.price_cents != null) {
    ticket_class.cost = `USD,${tc.price_cents}`;
  } else {
    // invalid paid or unknown → donation
    ticket_class.donation = true;
  }

  return { ticket_class };
}
