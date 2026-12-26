'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { LocalEvent } from '@/lib/types/event';

export default function Home() {
  const [events, setEvents] = useState<LocalEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/events')
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setEvents(data.events || []);
      })
      .catch((err) => setError(err.message || 'Failed to load events'))
      .finally(() => setLoading(false));
  }, []);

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
      {error && <p className="text-red-600">Error: {error}</p>}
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
              {events.map((event) => (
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
                  <td className="border p-3">
                    <Link href={`/events/${event.id}`} className="text-blue-600 hover:underline">
                      Edit
                    </Link>
                    {event.status === 'live' && event.eventbriteId && (
                      <a
                        href={`https://www.eventbrite.com/e/${event.eventbriteId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-3 text-green-600 hover:underline"
                      >
                        View
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
