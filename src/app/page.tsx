'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { LocalEvent } from '@/lib/types/event';

export default function Home() {
  const [events, setEvents] = useState<LocalEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; action: 'cancel' | 'delete'; title: string } | null>(null);

  const loadEvents = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/events');
      const data = await res.json();
      if (data.error) throw new Error(data.error);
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

  const handleAction = async (id: string, action: 'cancel' | 'delete') => {
    setActionLoading(id);
    setError(null);
    setMessage(null);
    try {
      const url = action === 'cancel' ? `/api/events/${id}/cancel` : `/api/events/${id}`;
      const method = action === 'cancel' ? 'POST' : 'DELETE';
      const res = await fetch(url, { method });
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
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Events</h1>
        <Link
          href="/events/new"
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          Create New Event
        </Link>
      </div>

      {loading && <p>Loading events...</p>}
      {error && <p className="text-red-600 mb-4 p-3 bg-red-50 rounded">Error: {error}</p>}
      {message && <p className="text-green-600 mb-4 p-3 bg-green-50 rounded">{message}</p>}
      {!loading && !error && events.length === 0 && <p>No events yet. Create one to get started.</p>}

      {!loading && events.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-gray-300 bg-white">
            <thead>
              <tr className="bg-gray-100">
                <th className="border p-3 text-left">Title</th>
                <th className="border p-3 text-left">Status</th>
                <th className="border p-3 text-left">Start</th>
                <th className="border p-3 text-left">Eventbrite ID</th>
                <th className="border p-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => {
                const isBusy = actionLoading === event.id;
                const canCancel = event.status === 'live' || event.status === 'draft';
                return (
                  <tr key={event.id} className="hover:bg-gray-50">
                    <td className="border p-3">{event.title}</td>
                    <td className="border p-3">
                      <span
                        className={`px-2 py-1 rounded text-xs font-medium ${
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
                    </td>
                    <td className="border p-3">{new Date(event.start).toLocaleString()}</td>
                    <td className="border p-3 font-mono text-sm">{event.eventbriteId || '—'}</td>
                    <td className="border p-3 space-x-2">
                      <Link href={`/events/${event.id}`} className="text-blue-600 hover:underline">
                        Edit
                      </Link>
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
                      {canCancel && (
                        <button
                          onClick={() => setConfirm({ id: event.id, action: 'cancel', title: event.title })}
                          disabled={isBusy}
                          className="text-orange-600 hover:underline disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        onClick={() => setConfirm({ id: event.id, action: 'delete', title: event.title })}
                        disabled={isBusy}
                        className="text-red-600 hover:underline disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {confirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl max-w-md mx-4">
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
              <button
                onClick={() => handleAction(confirm.id, confirm.action)}
                disabled={!!actionLoading}
                className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading ? 'Working...' : confirm.action === 'cancel' ? 'Cancel Event' : 'Delete Event'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
