/**
 * Tiny pure relative-time helper for lastSyncedAt display.
 * Returns a short phrase like "just now", "5 min ago", "2 hr ago", or an absolute date for older values.
 */

export function formatRelativeTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;

  const now = Date.now();
  const diffSec = Math.round((now - then) / 1000);

  if (diffSec < 0) {
    // Future (clock skew) — show absolute
    return formatAbsoluteTime(iso);
  }
  if (diffSec < 45) return "just now";
  if (diffSec < 90) return "1 min ago";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min ago`;
  if (diffSec < 5400) return "1 hr ago";
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hr ago`;
  if (diffSec < 172800) return "yesterday";

  return formatAbsoluteTime(iso);
}

/**
 * Tiny pure absolute-time helper for lastSyncedAt a11y (title / aria-label).
 * Returns a locale string like "12/31/2026, 5:11:00 PM" or null for invalid input.
 */
export function formatAbsoluteTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString();
}
