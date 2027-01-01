'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Alert from '@/components/Alert';

const freeOnlyMode = process.env.NEXT_PUBLIC_FREE_ONLY_MODE !== 'false';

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

function formatDatetimeLocal(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function NewEventPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [imageWarning, setImageWarning] = useState<string | null>(null);
  const [imageDims, setImageDims] = useState<{ width: number; height: number; ratio: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [categories, setCategories] = useState<Array<{ id: string; name: string; subcategories?: Array<{ id: string; name: string }> }>>([]);
  const [formats, setFormats] = useState<Array<{ id: string; name: string }>>([]);
  const [lookupsLoaded, setLookupsLoaded] = useState(false);

  const defaultStart = useMemo(() => getNextMonday(9), []);
  const defaultEnd = useMemo(() => getNextMonday(10), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/eventbrite/lookups');
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        setCategories(data.categories || []);
        setFormats(data.formats || []);
      } catch {
        // soft fail — keep free-text fallback if needed
      } finally {
        if (!cancelled) setLookupsLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedCategory = categories.find((c) => c.id === form.category_id);
  const subcategories = selectedCategory?.subcategories || [];

  const [form, setForm] = useState({
    title: 'Creative Workshop',
    description: 'Enjoy networking with creatives around the world!',
    start: defaultStart,
    end: defaultEnd,
    timezone: 'America/Phoenix',
    capacity: '100',
    online_event: true,
    online_url: 'https://discord.com/invite/kgEg647buC',
    category_id: '',
    subcategory_id: '',
    format_id: '',
    tags: '',
    venueName: 'Azur Agency',
    venueAddress: '1632 N Louis Ln',
    venueCity: 'Tucson',
    venueRegion: 'Arizona',
    venuePostalCode: '85712',
    venueCountry: 'United States',
    ticketName: 'General Admission',
    ticketType: 'free' as 'donation' | 'free' | 'paid',
    ticketQuantity: '100',
    ticketPrice: '',
    imageData: '',
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    setForm((prev) => {
      const next = {
        ...prev,
        [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
      };

      // Preserve duration when start changes
      if (name === 'start' && prev.start && prev.end) {
        const oldStart = new Date(prev.start);
        const oldEnd = new Date(prev.end);
        if (!isNaN(oldStart.getTime()) && !isNaN(oldEnd.getTime())) {
          const durationMs = oldEnd.getTime() - oldStart.getTime();
          const newStart = new Date(value);
          if (!isNaN(newStart.getTime())) {
            const newEnd = new Date(newStart.getTime() + durationMs);
            next.end = formatDatetimeLocal(newEnd);
          }
        }
      }

      return next;
    });
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setImageError(null);
    setImageWarning(null);
    setImageDims(null);
    setImagePreview(null);
    setForm((prev) => ({ ...prev, imageData: '' }));

    if (!file) return;

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setImageError('Only JPEG or PNG images are allowed.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setImageError('Image must be 10 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const width = img.naturalWidth;
        const height = img.naturalHeight;
        const ratio = width / height;

        setImageDims({ width, height, ratio });
        setImagePreview(dataUrl);

        if (width < 1080 || height < 540) {
          setImageError(`Image is too small (${width}×${height}). Minimum recommended: 1080×540 (prefer 2160×1080).`);
          setForm((prev) => ({ ...prev, imageData: '' }));
          return;
        }

        if (ratio < 1.8 || ratio > 2.2) {
          setImageWarning(
            `Aspect ratio is ${ratio.toFixed(2)}:1 (not ~2:1). Eventbrite will crop it. Recommended: 2160×1080 (2:1).`
          );
        }

        setForm((prev) => ({ ...prev, imageData: dataUrl }));
      };
      img.onerror = () => setImageError('Could not read image dimensions.');
      img.src = dataUrl;
    };
    reader.onerror = () => setImageError('Failed to read file.');
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    if (imageError) {
      setError(imageError);
      setLoading(false);
      return;
    }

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
    if (form.category_id.trim()) payload.category_id = form.category_id.trim();
    if (form.subcategory_id.trim()) payload.subcategory_id = form.subcategory_id.trim();
    if (form.format_id.trim()) payload.format_id = form.format_id.trim();
    if (form.tags.trim()) payload.tags = form.tags.trim();
    if (form.imageData) payload.imageData = form.imageData;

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

      const warning = data.warning ? ` (warning: ${data.warning})` : '';
      setSuccess(`Event created! Local ID: ${data.event.id}${warning}`);
      setTimeout(() => router.push(`/events/${data.event.id}`), 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-4 focus:left-4 focus:bg-white focus:px-4 focus:py-2 focus:rounded focus:shadow-lg focus:ring-2 focus:ring-blue-500 focus:text-gray-900"
      >
        Skip to main content
      </a>
      <div className="max-w-2xl mx-auto p-6">
        <header className="mb-4">
          <Link href="/" className="text-blue-600 hover:underline mb-4 inline-block">
            ← Back to list
          </Link>
          <h1 className="text-2xl font-bold mb-4">Create New Event</h1>
        </header>

        <main id="main-content">
          <Alert type="error" message={error} onDismiss={() => setError(null)} autoHideMs={0} />
          <Alert type="success" message={success} onDismiss={() => setSuccess(null)} />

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
        <p className="text-xs text-gray-500 -mt-2">Changing the start time automatically adjusts the end time to preserve the original duration.</p>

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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Category</label>
            {categories.length > 0 ? (
              <select
                name="category_id"
                value={form.category_id}
                onChange={(e) => {
                  handleChange(e);
                  // clear subcategory when category changes
                  setForm((prev) => ({ ...prev, subcategory_id: '' }));
                }}
                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">— Select category —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                name="category_id"
                value={form.category_id}
                onChange={handleChange}
                placeholder={lookupsLoaded ? "Category ID (lookups unavailable)" : "Loading categories…"}
                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            )}
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Subcategory</label>
            {subcategories.length > 0 ? (
              <select
                name="subcategory_id"
                value={form.subcategory_id}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">— Select subcategory —</option>
                {subcategories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                name="subcategory_id"
                value={form.subcategory_id}
                onChange={handleChange}
                placeholder={form.category_id ? "Subcategory ID" : "Select a category first"}
                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={!form.category_id && categories.length > 0}
              />
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Format (Event Type)</label>
          {formats.length > 0 ? (
            <select
              name="format_id"
              value={form.format_id}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">— Select format —</option>
              {formats.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              name="format_id"
              value={form.format_id}
              onChange={handleChange}
              placeholder={lookupsLoaded ? "Format ID (lookups unavailable)" : "Loading formats…"}
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          )}
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Tags (comma-separated, local only)</label>
          <input
            name="tags"
            value={form.tags}
            onChange={handleChange}
            placeholder="workshop, networking, creative"
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="text-xs text-gray-500 mt-1">Stored locally only. Tags are not writable via the Eventbrite public API — configure them on Eventbrite after create.</p>
        </div>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-3 text-sm text-blue-800 rounded">
          <strong>Note:</strong> Dashboard is the source of truth for create. After publishing, use Refresh from Eventbrite (on list/edit) to pull back status/dates/name if you edit on Eventbrite. Donation tickets are temporarily disabled (all events free) to simplify tax testing. Tax Settings, discovery tags, and structured Online Event Page modules remain UI-only in Eventbrite. Category/subcategory/format now use dropdowns when lookups succeed.
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Event image (optional)</label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png"
            onChange={handleImageChange}
            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
          />
          {imagePreview && (
            <div className="mt-2">
              <img src={imagePreview} alt="Preview" className="max-w-xs rounded border" />
              {imageDims && (
                <p className="text-xs text-gray-600 mt-1">
                  {imageDims.width}×{imageDims.height} ({imageDims.ratio.toFixed(2)}:1)
                </p>
              )}
            </div>
          )}
          {imageError && <p className="text-red-600 text-sm mt-1">{imageError}</p>}
          {imageWarning && <p className="text-yellow-700 text-sm mt-1">{imageWarning}</p>}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Venue name</label>
            <input
              name="venueName"
              value={form.venueName}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Address</label>
            <input
              name="venueAddress"
              value={form.venueAddress}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">City</label>
            <input
              name="venueCity"
              value={form.venueCity}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Region / State</label>
            <input
              name="venueRegion"
              value={form.venueRegion}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Postal code</label>
            <input
              name="venuePostalCode"
              value={form.venuePostalCode}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Country</label>
          <input
            name="venueCountry"
            value={form.venueCountry}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="border-t pt-4">
          <h2 className="text-lg font-semibold mb-2">Ticket Class</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <input
                name="ticketName"
                value={form.ticketName}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Type</label>
              <select
                name="ticketType"
                value={form.ticketType}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={freeOnlyMode}
              >
                <option value="free">Free</option>
                {!freeOnlyMode && (
                  <>
                    <option value="donation">Donation</option>
                    <option value="paid">Paid</option>
                  </>
                )}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                {freeOnlyMode
                  ? 'Donation/paid options disabled (FREE_ONLY_MODE). Set NEXT_PUBLIC_FREE_ONLY_MODE=false (and FREE_ONLY_MODE=false) to re-enable.'
                  : 'Donation and paid tickets available. Tax Settings may still be required in Eventbrite.'}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium mb-1">Quantity</label>
              <input
                type="number"
                name="ticketQuantity"
                value={form.ticketQuantity}
                onChange={handleChange}
                min="1"
                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                  step="0.01"
                  min="0"
                  className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Creating...' : 'Create Event'}
        </button>
      </form>
        </main>
      </div>
    </>
  );
}
