'use client';

import { formatRelativeTime, formatAbsoluteTime } from '@/lib/relative-time';

interface LastSyncedAtDisplayProps {
  lastSyncedAt: string | null | undefined;
  /** 'list' shows "Synced … ago"; 'edit' shows "Last synced from Eventbrite: … (absolute)" */
  variant?: 'list' | 'edit';
  className?: string;
}

/**
 * Reusable display for lastSyncedAt with relative visible text + absolute time in title/aria-label.
 * Renders nothing when the timestamp is missing or invalid.
 */
export default function LastSyncedAtDisplay({
  lastSyncedAt,
  variant = 'list',
  className,
}: LastSyncedAtDisplayProps) {
  const relative = formatRelativeTime(lastSyncedAt);
  const absolute = formatAbsoluteTime(lastSyncedAt);
  if (!relative) return null;

  const a11y = absolute ? `Last synced from Eventbrite: ${absolute}` : undefined;

  if (variant === 'edit') {
    return (
      <p
        className={className ?? 'text-xs text-gray-500 mb-4'}
        title={a11y}
        aria-label={a11y}
      >
        Last synced from Eventbrite: {relative}
        {absolute && <span className="text-gray-400"> ({absolute})</span>}
      </p>
    );
  }

  return (
    <div
      className={className ?? 'text-xs text-gray-500 mt-1'}
      title={a11y}
      aria-label={a11y}
    >
      Synced {relative}
    </div>
  );
}
