'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import type { LocalEvent } from '@/lib/types/event';
import Alert from '@/components/Alert';
import ActionButton from '@/components/ActionButton';
import { formatRelativeTime, formatAbsoluteTime } from '@/lib/relative-time';

type StatusFilter = 'all' | 'draft' | 'live' | 'canceled';

export default function Home() {
  const [events, setEvents] = useState<LocalEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; action: 'cancel' | 'delete'; title: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [taxManageUrl, setTaxManageUrl] = useState<string | null>(null);

  const loadEvents = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/events', { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || data.error) {
        const msg = data.error || 'Failed to load events';
        if (res.status === 401 || msg.toLowerCase().includes('unauthorized')) {
          throw new Error('Unauthorized — please log in');
        }
        throw new Error(msg);
      }
      setEvents(data.events || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      window.location.href = '/login';
    } catch {
      // ignore
    }
  };

  const filteredEvents = useMemo(() => {
    if (statusFilter === 'all') {
      return events.filter((e) => e.status !== 'deleted');
    }
    return events.filter((e) => e.status === statusFilter);
  }, [events, statusFilter]);

  const handlePublish = async (id: string) => {
    if (!window.confirm('Publish this event on Eventbrite?')) return;
    setActionLoading(`${id}:publish`);
    setError(null);
    setMessage(null);
    setTaxManageUrl(null);
    try {
      const res = await fetch(`/api/events/${id}/publish`, { method: 'POST', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) {
        if (data.manageUrl) {
          setTaxManageUrl(data.manageUrl);
          setError(data.message || data.error || 'Tax Settings Required');
          return;
        }
        throw new Error(data.error || data.message || 'Publish failed');
      }
      setMessage('Event published successfully!');
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSync = async (id: string) => {
    setActionLoading(`${id}:sync`);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/events/${id}/sync-from-eventbrite`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Sync failed');
      setMessage(data.message || 'Refreshed from Eventbrite');
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleAction = async (id: string, action: 'cancel' | 'delete') => {
    setActionLoading(`${id}:${action}`);
    setError(null);
    setMessage(null);
    try {
      const url = action === 'cancel' ? `/api/events/${id}/cancel` : `/api/events/${id}`;
      const method = action === 'cancel' ? 'POST' : 'DELETE';
      const res = await fetch(url, { method, credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || `${action} failed`);
      setMessage(data.message || `Event ${action}ed successfully`);
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setActionLoading(null);
      setConfirm(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <h1 className="text-3xl font-bold">Events</h1>
        <div className="flex items-center gap-3">
          <button
            onClick={handleLogout}
            className="text-sm text-gray-600 hover:text-gray-900 underline"
          >
            Log out
          </button>
          <Link
            href="/events/new"
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 whitespace-nowrap"
          >
            Create New Event
          </Link>
        </div>
      </div>

      {loading && <p>Loading events...</p>}
      <Alert type="error" message={error} onDismiss={() => setError(null)} autoHideMs={0}>
        {taxManageUrl && (
          <a
            href={taxManageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 text-sm font-medium"
          >
            Finalize Tax Settings on Eventbrite ↗
          </a>
        )}
        {error?.toLowerCase().includes('unauthorized') && (
          <p className="mt-2">
            <Link href="/login" className="text-blue-600 hover:underline font-medium">
              Go to login
            </Link>
          </p>
        )}
      </Alert>
      <Alert type="success" message={message} onDismiss={() => setMessage(null)} />
      {!loading && !error && events.filter((e) => e.status !== 'deleted').length === 0 && (
        <p>No events yet. Create one to get started.</p>
      )}

      {!loading && events.filter((e) => e.status !== 'deleted').length > 0 && (
        <>
          <div className="mb-4 flex items-center gap-3">
            <label htmlFor="status-filter" className="text-sm font-medium text-gray-700">
              Status:
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="border border-gray-300 rounded px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All</option>
              <option value="draft">Draft</option>
              <option value="live">Live</option>
              <option value="canceled">Canceled</option>
            </select>
            <span className="text-sm text-gray-500">
              {filteredEvents.length} event{filteredEvents.length !== 1 ? 's' : ''}
            </span>
          </div>

          {filteredEvents.length === 0 ? (
            <p className="text-gray-600">No events match the selected status.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full border-collapse bg-white min-w-[640px]">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border-b border-gray-200 p-3 text-left text-sm font-semibold">Title</th>
                    <th className="border-b border-gray-200 p-3 text-left text-sm font-semibold">Status</th>
                    <th className="border-b border-gray-200 p-3 text-left text-sm font-semibold">Start</th>
                    <th className="border-b border-gray-200 p-3 text-left text-sm font-semibold">Eventbrite ID</th>
                    <th className="border-b border-gray-200 p-3 text-left text-sm font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEvents.map((event) => {
                    const isBusy = actionLoading?.startsWith(`${event.id}:`) ?? false;
                    const canCancel = event.status === 'live' || event.status === 'draft';
                    return (
                      <tr key={event.id} className="hover:bg-gray-50 border-b border-gray-100 last:border-b-0">
                        <td className="p-3 text-sm">{event.title}</td>
                        <td className="p-3">
                          <span
                            className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                              event.status === 'live'
                                ? 'bg-green-100 text-green-800'
                                : event.status === 'draft'
                                ? 'bg-yellow-100 text-yellow-800'
                                : event.status === 'canceled'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}
                          >
                            {event.status}
                          </span>
                          {event.lastSyncedAt && formatRelativeTime(event.lastSyncedAt) && (
                            <div
                              className="text-xs text-gray-500 mt-1"
                              title={formatAbsoluteTime(event.lastSyncedAt) ? `Last synced from Eventbrite: ${formatAbsoluteTime(event.lastSyncedAt)}` : undefined}
                              aria-label={formatAbsoluteTime(event.lastSyncedAt) ? `Last synced from Eventbrite: ${formatAbsoluteTime(event.lastSyncedAt)}` : undefined}
                            >
                              Synced {formatRelativeTime(event.lastSyncedAt)}
                            </div>
                          )}
                        </td>
                        <td className="p-3 text-sm whitespace-nowrap">{new Date(event.start).toLocaleString()}</td>
                        <td className="p-3 font-mono text-xs">{event.eventbriteId || '—'}</td>
                        <td className="p-3 text-sm space-x-2 whitespace-nowrap">
                          <Link href={`/events/${event.id}`} className="text-blue-600 hover:underline">
                            Edit
                          </Link>
                          {event.status === 'draft' && event.eventbriteId && (
                            <ActionButton
                              onClick={() => handlePublish(event.id)}
                              isLoading={actionLoading === `${event.id}:publish`}
                              loadingLabel="Publishing…"
                              disabled={isBusy}
                              className="text-purple-600 hover:underline disabled:opacity-50"
                            >
                              Publish
                            </ActionButton>
                          )}
                          {event.status === 'live' && event.eventbriteId && (
                            <a
                              href={`https://www.eventbrite.com/e/${event.eventbriteId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-green-600 hover:underline"
                            >
                              View
                            </a>
                          )}
                          {event.eventbriteId && (
                            <ActionButton
                              onClick={() => handleSync(event.id)}
                              isLoading={actionLoading === `${event.id}:sync`}
                              loadingLabel="Refreshing…"
                              disabled={isBusy}
                              className="text-indigo-600 hover:underline disabled:opacity-50"
                              title="Pull latest status, dates, name, and image from Eventbrite"
                            >
                              Refresh
                            </ActionButton>
                          )}
                          {event.eventbriteId && (
                            <a
                              href={`https://www.eventbrite.com/manage/events/${event.eventbriteId}/`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline"
                              title="Configure tags, Online Event Page, and other UI-only settings"
                            >
                              Manage ↗
                            </a>
                          )}
                          {canCancel && (
                            <ActionButton
                              onClick={() => setConfirm({ id: event.id, action: 'cancel', title: event.title })}
                              isLoading={actionLoading === `${event.id}:cancel`}
                              loadingLabel="Canceling…"
                              disabled={isBusy}
                              className="text-orange-600 hover:underline disabled:opacity-50"
                            >
                              Cancel
                            </ActionButton>
                          )}
                          <ActionButton
                            onClick={() => setConfirm({ id: event.id, action: 'delete', title: event.title })}
                            isLoading={actionLoading === `${event.id}:delete`}
                            loadingLabel="Deleting…"
                            disabled={isBusy}
                            className="text-red-600 hover:underline disabled:opacity-50"
                          >
                            Delete
                          </ActionButton>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {confirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-lg shadow-xl max-w-md w-full">
            <h2 className="text-lg font-bold mb-2">
              Confirm {confirm.action === 'cancel' ? 'Cancel' : 'Delete'}
            </h2>
            <p className="mb-4 text-sm text-gray-700">
              {confirm.action === 'cancel'
                ? `Cancel "${confirm.title}"? This will cancel it on Eventbrite (if linked) and mark it canceled locally.`
                : `Delete "${confirm.title}"? This will attempt to cancel then delete on Eventbrite and mark the local record as deleted. This cannot be easily undone.`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirm(null)}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                Cancel
              </button>
              <ActionButton
                onClick={() => handleAction(confirm.id, confirm.action)}
                isLoading={!!actionLoading}
                loadingLabel={
                  actionLoading?.endsWith(':cancel')
                    ? 'Canceling…'
                    : actionLoading?.endsWith(':delete')
                    ? 'Deleting…'
                    : confirm.action === 'cancel'
                    ? 'Cancel Event'
                    : 'Delete Event'
                }
                className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 disabled:opacity-50"
              >
                {confirm.action === 'cancel' ? 'Cancel Event' : 'Delete Event'}
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      <footer className="mt-8 text-center text-xs text-gray-500">
        <a href="/api/health" target="_blank" rel="noopener noreferrer" className="hover:underline">
          Health check
        </a>
      </footer>
    </div>
  );
}
