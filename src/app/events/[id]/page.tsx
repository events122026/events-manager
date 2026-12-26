'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import type { LocalEvent } from '@/lib/types/event';

export default function EditEventPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();

  const [event, setEvent] = useState<LocalEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    start: '',
    end: '',
    timezone: 'UTC',
    currency: 'USD',
    capacity: '',
  });

  useEffect(() => {
    if (!id) return;
    fetch(`/api/events/${id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        const ev = data.event as LocalEvent;
        setEvent(ev);

        // Convert ISO to datetime-local format (YYYY-MM-DDTHH:mm)
        const toLocalInput = (iso: string) => {
          const d = new Date(iso);
          const pad = (n: number) => n.toString().padStart(2, '0');
          return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        };

        setForm({
          title: ev.title,
          description: ev.description || '',
          start: toLocalInput(ev.start),
          end: toLocalInput(ev.end),
          timezone: ev.timezone || 'UTC',
          currency: ev.currency || 'USD',
          capacity: ev.capacity != null ? String(ev.capacity) : '',
        });
      })
      .catch((err) => setError(err.message || 'Failed to load event'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    const payload: Record<string, unknown> = {
      title: form.title,
      description: form.description || undefined,
      start: new Date(form.start).toISOString(),
      end: new Date(form.end).toISOString(),
      timezone: form.timezone,
      currency: form.currency,
    };
    if (form.capacity) payload.capacity = parseInt(form.capacity, 10);

    try {
      const res = await fetch(`/api/events/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      setEvent(data.event);
      setMessage('Event updated successfully');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!window.confirm('Publish this event on Eventbrite?')) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/events/${id}/publish`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Publish failed');
      setEvent(data.event);
      setMessage('Event published successfully!');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      setMessage(data.message || 'Event canceled/deleted');
      setTimeout(() => router.push('/'), 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setSaving(false);
      setShowDeleteConfirm(false);
    }
  };

  if (loading) return <div className="p-6 max-w-2xl mx-auto">Loading event...</div>;
  if (error && !event) return <div className="p-6 max-w-2xl mx-auto text-red-600">Error: {error}</div>;
  if (!event) return null;

  return (
    <div className="max-w-2xl mx-auto p-6">
      <Link href="/" className="text-blue-600 hover:underline mb-4 inline-block">
        ← Back to list
      </Link>
      <h1 className="text-2xl font-bold mb-1">Edit Event</h1>
      <p className="text-sm text-gray-600 mb-4">
        Status: <span className="font-medium">{event.status}</span>
        {event.eventbriteId && ` · Eventbrite ID: ${event.eventbriteId}`}
      </p>

      {event.status === 'live' && event.eventbriteId && (
        <a
          href={`https://www.eventbrite.com/e/${event.eventbriteId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block mb-4 text-green-600 hover:underline"
        >
          View public Eventbrite page ↗
        </a>
      )}

      {error && <p className="text-red-600 mb-4 p-3 bg-red-50 rounded">{error}</p>}
      {message && <p className="text-green-600 mb-4 p-3 bg-green-50 rounded">{message}</p>}

      <form onSubmit={handleUpdate} className="space-y-4 bg-white p-6 rounded shadow mb-6">
        <div>
          <label className="block text-sm font-medium mb-1">Title *</label>
          <input
            name="title"
            value={form.title}
            onChange={handleChange}
            required
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Description</label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            rows={4}
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Start *</label>
            <input
              type="datetime-local"
              name="start"
              value={form.start}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 rounded px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">End *</label>
            <input
              type="datetime-local"
              name="end"
              value={form.end}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 rounded px-3 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Timezone</label>
            <input
              name="timezone"
              value={form.timezone}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Currency</label>
            <input
              name="currency"
              value={form.currency}
              onChange={handleChange}
              maxLength={3}
              className="w-full border border-gray-300 rounded px-3 py-2"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Capacity</label>
          <input
            type="number"
            name="capacity"
            value={form.capacity}
            onChange={handleChange}
            min="1"
            className="w-full border border-gray-300 rounded px-3 py-2"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>

      <div className="flex gap-3">
        {event.status === 'draft' && (
          <button
            onClick={handlePublish}
            disabled={saving}
            className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:opacity-50"
          >
            Publish to Eventbrite
          </button>
        )}
        <button
          onClick={() => setShowDeleteConfirm(true)}
          disabled={saving}
          className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 disabled:opacity-50"
        >
          Cancel / Delete
        </button>
      </div>

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl max-w-md mx-4">
            <h2 className="text-lg font-bold mb-2">Confirm Cancel / Delete</h2>
            <p className="mb-4 text-sm text-gray-700">
              This will attempt to cancel (and delete if possible) the event on Eventbrite and mark it as deleted locally. This cannot be easily undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={saving}
                className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 disabled:opacity-50"
              >
                {saving ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
