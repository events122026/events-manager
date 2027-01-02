/**
 * Pure helpers for Eventbrite URLs.
 * No React or side effects.
 */

/**
 * Builds the standard Eventbrite manage URL for an event.
 * Returns null if the ID is missing, empty, or whitespace-only.
 *
 * Example: buildEventbriteManageUrl("123456789") => "https://www.eventbrite.com/manage/events/123456789/"
 */
export function buildEventbriteManageUrl(eventbriteId: string | null | undefined): string | null {
  if (!eventbriteId || typeof eventbriteId !== 'string') return null;
  const trimmed = eventbriteId.trim();
  if (!trimmed) return null;
  return `https://www.eventbrite.com/manage/events/${trimmed}/`;
}
