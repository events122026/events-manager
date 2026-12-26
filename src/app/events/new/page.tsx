'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function NewEventPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    start: '',
    end: '',
    timezone: 'UTC',
    currency: 'USD',
    capacity: '',
    online_event: false,
    venueName: '',
    venueCity: '',
    venueCountry: '',
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    const payload: Record<string, unknown> = {
      title: form.title,
      description: form.description || undefined,
      start: new Date(form.start).toISOString(),
      end: new Date(form.end).toISOString(),
      timezone: form.timezone,
      currency: form.currency,
      online_event: form.online_event,
    };

    if (form.capacity) payload.capacity = parseInt(form.capacity, 10);

    if (form.venueName || form.venueCity || form.venueCountry) {
      payload.venue = {
        name: form.venueName || undefined,
        city: form.venueCity || undefined,
        country: form.venueCountry || undefined,
      };
    }

    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to create event');

      setSuccess(`Event created! Local ID: ${data.event.id}`);
      setTimeout(() => router.push(`/events/${data.event.id}`), 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6">
      <Link href="/" className="text-blue-600 hover:underline mb-4 inline-block">
        ← Back to list
      </Link>
      <h1 className="text-2xl font-bold mb-4">Create New Event</h1>

      {error && <p className="text-red-600 mb-4 p-3 bg-red-50 rounded">{error}</p>}
      {success && <p className="text-green-600 mb-4 p-3 bg-green-50 rounded">{success}</p>}

      <form onSubmit={handleSubmit} className="space-y-4 bg-white p-6 rounded shadow">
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
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Currency</label>
            <input
              name="currency"
              value={form.currency}
              onChange={handleChange}
              maxLength={3}
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="flex items-center">
            <input
              type="checkbox"
              name="online_event"
              checked={form.online_event}
              onChange={handleChange}
              className="mr-2"
            />
            Online Event
          </label>
        </div>

        <fieldset className="border border-gray-300 p-4 rounded">
          <legend className="text-sm font-medium px-1">Venue (optional)</legend>
          <div className="space-y-2 mt-2">
            <input
              name="venueName"
              value={form.venueName}
              onChange={handleChange}
              placeholder="Venue name"
              className="w-full border border-gray-300 rounded px-3 py-2"
            />
            <input
              name="venueCity"
              value={form.venueCity}
              onChange={handleChange}
              placeholder="City"
              className="w-full border border-gray-300 rounded px-3 py-2"
            />
            <input
              name="venueCountry"
              value={form.venueCountry}
              onChange={handleChange}
              placeholder="Country"
              className="w-full border border-gray-300 rounded px-3 py-2"
            />
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={loading}
          className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Creating...' : 'Create Event'}
        </button>
      </form>
    </div>
  );
}
