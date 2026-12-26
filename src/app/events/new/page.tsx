'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

function getNextMonday(hour: number): string {
  const now = new Date();
  const day = now.getDay(); // 0 Sun … 6 Sat
  let daysUntil = (1 - day + 7) % 7;
  if (daysUntil === 0) daysUntil = 7; // always the upcoming Monday, not today
  const next = new Date(now);
  next.setDate(now.getDate() + daysUntil);
  next.setHours(hour, 0, 0, 0);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T${pad(hour)}:00`;
}

export default function NewEventPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const defaultStart = useMemo(() => getNextMonday(9), []);
  const defaultEnd = useMemo(() => getNextMonday(10), []);

  const [form, setForm] = useState({
    title: 'Creative Workshop',
    description: 'Enjoy networking with creatives around the world!',
    start: defaultStart,
    end: defaultEnd,
    timezone: 'America/Phoenix',
    capacity: '100',
    online_event: true,
    online_url: 'https://discord.com/invite/kgEg647buC',
    venueName: 'Azur Agency',
    venueAddress: '1632 N Louis Ln',
    venueCity: 'Tucson',
    venueRegion: 'Arizona',
    venuePostalCode: '85712',
    venueCountry: 'United States',
    ticketName: 'General Admission',
    ticketType: 'donation' as 'donation' | 'free' | 'paid',
    ticketQuantity: '100',
    ticketPrice: '',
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

    // Validate end > start
    if (new Date(form.end) <= new Date(form.start)) {
      setError('End time must be after start time');
      setLoading(false);
      return;
    }

    const payload: Record<string, unknown> = {
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      start: new Date(form.start).toISOString(),
      end: new Date(form.end).toISOString(),
      timezone: form.timezone,
      currency: 'USD', // hardcoded
      online_event: form.online_event,
    };

    if (form.capacity) payload.capacity = parseInt(form.capacity, 10);
    if (form.online_event && form.online_url.trim()) {
      payload.online_url = form.online_url.trim();
    }

    // Venue: only include defined non-empty fields
    const venue: Record<string, string> = {};
    if (form.venueName.trim()) venue.name = form.venueName.trim();
    if (form.venueAddress.trim()) venue.address = form.venueAddress.trim();
    if (form.venueCity.trim()) venue.city = form.venueCity.trim();
    if (form.venueRegion.trim()) venue.region = form.venueRegion.trim();
    if (form.venuePostalCode.trim()) venue.postalCode = form.venuePostalCode.trim();
    if (form.venueCountry.trim()) venue.country = form.venueCountry.trim();
    if (Object.keys(venue).length > 0) payload.venue = venue;

    // Ticket class (always send so UI and API stay aligned)
    const ticketClass: Record<string, unknown> = {
      name: form.ticketName.trim() || 'General Admission',
      type: form.ticketType,
      quantity_total: form.ticketQuantity ? parseInt(form.ticketQuantity, 10) : 100,
    };
    if (form.ticketType === 'paid' && form.ticketPrice) {
      const dollars = parseFloat(form.ticketPrice);
      if (!isNaN(dollars) && dollars >= 0) {
        ticketClass.price_cents = Math.round(dollars * 100);
      }
    }
    payload.ticketClass = ticketClass;

    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Failed to create event');

      const warning = data.warning ? ` (ticket warning: ${data.warning})` : '';
      setSuccess(`Event created! Local ID: ${data.event.id}${warning}`);
      setTimeout(() => router.push(`/events/${data.event.id}`), 1500);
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
            rows={3}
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
            <select
              name="timezone"
              value={form.timezone}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="America/Phoenix">America/Phoenix (Tucson / MST)</option>
              <option value="America/Denver">America/Denver</option>
              <option value="America/Los_Angeles">America/Los_Angeles</option>
              <option value="America/New_York">America/New_York</option>
              <option value="UTC">UTC</option>
            </select>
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

        {form.online_event && (
          <div>
            <label className="block text-sm font-medium mb-1">Online venue URL</label>
            <input
              type="url"
              name="online_url"
              value={form.online_url}
              onChange={handleChange}
              placeholder="https://discord.com/invite/..."
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">Appended to the event description for Eventbrite.</p>
          </div>
        )}

        <fieldset className="border border-gray-300 p-4 rounded">
          <legend className="text-sm font-medium px-1">Venue (physical – optional / hybrid)</legend>
          <div className="space-y-2 mt-2">
            <input
              name="venueName"
              value={form.venueName}
              onChange={handleChange}
              placeholder="Venue name"
              className="w-full border border-gray-300 rounded px-3 py-2"
            />
            <input
              name="venueAddress"
              value={form.venueAddress}
              onChange={handleChange}
              placeholder="Address"
              className="w-full border border-gray-300 rounded px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                name="venueCity"
                value={form.venueCity}
                onChange={handleChange}
                placeholder="City"
                className="w-full border border-gray-300 rounded px-3 py-2"
              />
              <input
                name="venueRegion"
                value={form.venueRegion}
                onChange={handleChange}
                placeholder="Region / State"
                className="w-full border border-gray-300 rounded px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                name="venuePostalCode"
                value={form.venuePostalCode}
                onChange={handleChange}
                placeholder="Postal code"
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
          </div>
        </fieldset>

        <fieldset className="border border-gray-300 p-4 rounded">
          <legend className="text-sm font-medium px-1">Ticket class</legend>
          <div className="space-y-3 mt-2">
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <input
                name="ticketName"
                value={form.ticketName}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Type</label>
              <select
                name="ticketType"
                value={form.ticketType}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded px-3 py-2"
              >
                <option value="donation">Donation (free entry)</option>
                <option value="free">Free</option>
                <option value="paid">Paid</option>
              </select>
              {form.ticketType === 'donation' && (
                <p className="text-xs text-gray-500 mt-1">
                  Attendees can optionally donate; entry itself is free. Currency is always USD.
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-sm font-medium mb-1">Quantity</label>
                <input
                  type="number"
                  name="ticketQuantity"
                  value={form.ticketQuantity}
                  onChange={handleChange}
                  min="1"
                  className="w-full border border-gray-300 rounded px-3 py-2"
                />
              </div>
              {form.ticketType === 'paid' && (
                <div>
                  <label className="block text-sm font-medium mb-1">Price (USD)</label>
                  <input
                    type="number"
                    name="ticketPrice"
                    value={form.ticketPrice}
                    onChange={handleChange}
                    min="0"
                    step="0.01"
                    placeholder="10.00"
                    className="w-full border border-gray-300 rounded px-3 py-2"
                  />
                </div>
              )}
            </div>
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
