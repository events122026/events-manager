'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Alert from '@/components/Alert';
import { formatRelativeTime } from '@/lib/relative-time';

const freeOnlyMode = process.env.NEXT_PUBLIC_FREE_ONLY_MODE !== 'false';
import type { LocalEvent } from '@/lib/types/event';

function formatDatetimeLocal(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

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
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [imageWarning, setImageWarning] = useState<string | null>(null);
  const [imageDims, setImageDims] = useState<{ width: number; height: number; ratio: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [taxManageUrl, setTaxManageUrl] = useState<string | null>(null);
  const [categories, setCategories] = useState<Array<{ id: string; name: string; subcategories?: Array<{ id: string; name: string }> }>>([]);
  const [formats, setFormats] = useState<Array<{ id: string; name: string }>>([]);
  const [lookupsLoaded, setLookupsLoaded] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    start: '',
    end: '',
    timezone: 'America/Phoenix',
    capacity: '',
    online_event: false,
    online_url: '',
    category_id: '',
    subcategory_id: '',
    format_id: '',
    tags: '',
    venueName: '',
    venueAddress: '',
    venueCity: '',
    venueRegion: '',
    venuePostalCode: '',
    venueCountry: '',
    ticketName: 'General Admission',
    ticketType: 'free' as 'donation' | 'free' | 'paid',
    ticketQuantity: '100',
    ticketPrice: '',
    imageData: '',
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

        const tc = ev.ticketClasses?.[0];
        let ticketType: 'donation' | 'free' | 'paid' = 'free';
        let ticketPrice = '';
        if (tc?.type) {
          ticketType = tc.type;
        } else if (tc?.cost && tc.cost !== 'free') {
          ticketType = 'paid';
          // rough parse if display like "$10.00" or similar
          const match = tc.cost.match(/[\d.]+/);
          if (match) ticketPrice = match[0];
        }

        setForm({
          title: ev.title,
          description: ev.description || '',
          start: toLocalInput(ev.start),
          end: toLocalInput(ev.end),
          timezone: ev.timezone || 'America/Phoenix',
          capacity: ev.capacity != null ? String(ev.capacity) : '',
          online_event: ev.online_event ?? false,
          online_url: ev.online_url || '',
          category_id: ev.category_id || '',
          subcategory_id: ev.subcategory_id || '',
          format_id: ev.format_id || '',
          tags: ev.tags?.join(', ') || '',
          venueName: ev.venue?.name || '',
          venueAddress: ev.venue?.address || '',
          venueCity: ev.venue?.city || '',
          venueRegion: ev.venue?.region || '',
          venuePostalCode: ev.venue?.postalCode || '',
          venueCountry: ev.venue?.country || '',
          ticketName: tc?.name || 'General Admission',
          ticketType,
          ticketQuantity: tc?.quantityTotal != null ? String(tc.quantityTotal) : '100',
          ticketPrice,
          imageData: ev.imageData || '',
        });

        if (ev.imageData) {
          setImagePreview(ev.imageData);
        }
      })
      .catch((err) => setError(err.message || 'Failed to load event'))
      .finally(() => setLoading(false));
  }, [id]);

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
        // soft fail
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
  const manageBase = event?.eventbriteId
    ? `https://www.eventbrite.com/manage/events/${event.eventbriteId}/`
    : null;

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

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    if (imageError) {
      setError(imageError);
      setSaving(false);
      return;
    }

    // Validate end > start
    if (new Date(form.end) <= new Date(form.start)) {
      setError('End time must be after start time');
      setSaving(false);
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
    } else {
      payload.online_url = '';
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

    // Ticket class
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
      const res = await fetch(`/api/events/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Update failed');
      setEvent(data.event);
      const note = data.note ? ` (${data.note})` : '';
      setMessage(`Event updated successfully${note}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/events/${id}/sync-from-eventbrite`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Sync failed');
      const ev = data.event as LocalEvent;
      setEvent(ev);
      // Refresh form fields from synced data
      const toLocalInput = (iso: string) => {
        const d = new Date(iso);
        const pad = (n: number) => n.toString().padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      };
      setForm((prev) => ({
        ...prev,
        title: ev.title,
        description: ev.description || '',
        start: toLocalInput(ev.start),
        end: toLocalInput(ev.end),
        timezone: ev.timezone || prev.timezone,
      }));
      if (ev.imageUrl) setImagePreview(ev.imageUrl);
      setMessage(data.message || 'Refreshed from Eventbrite');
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
    setTaxManageUrl(null);
    try {
      const res = await fetch(`/api/events/${id}/publish`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        if (data.manageUrl) {
          setTaxManageUrl(data.manageUrl);
          setError(data.message || data.error || 'Tax Settings Required');
          return;
        }
        throw new Error(data.error || data.message || 'Publish failed');
      }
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
      <p className="text-sm text-gray-600 mb-1">
        Status: <span className="font-medium">{event.status}</span>
        {event.eventbriteId && ` · Eventbrite ID: ${event.eventbriteId}`}
      </p>
      {event.lastSyncedAt ? (
        <p className="text-xs text-gray-500 mb-4">
          Last synced from Eventbrite: {formatRelativeTime(event.lastSyncedAt)}
          <span className="text-gray-400"> ({new Date(event.lastSyncedAt).toLocaleString()})</span>
        </p>
      ) : (
        <div className="mb-4" />
      )}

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
      </Alert>
      <Alert type="success" message={message} onDismiss={() => setMessage(null)} />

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
            <p className="text-xs text-gray-500 mt-1">Stored locally and appended to description. Structured Online Event Page modules are UI-only on Eventbrite.</p>
            {manageBase && (
              <a
                href={manageBase}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-2 text-sm text-blue-600 hover:underline"
              >
                Edit Online Event Page on Eventbrite ↗
              </a>
            )}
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
          <p className="text-xs text-gray-500 mt-1">Stored locally only. Tags are not writable via the Eventbrite public API.</p>
          {manageBase && (
            <a
              href={manageBase}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-1 text-sm text-blue-600 hover:underline"
            >
              Manage tags on Eventbrite ↗
            </a>
          )}
        </div>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-3 text-sm text-blue-800 rounded">
          <strong>Note:</strong> Dashboard is the source of truth for create. Use the Refresh from Eventbrite button to pull back status/dates/name after Eventbrite-side edits (stores and displays last synced time). Donation tickets are temporarily disabled (all events free) to simplify tax testing. Tax Settings, discovery tags, and structured Online Event Page modules remain UI-only in Eventbrite.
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

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={saving}
            className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Update Event'}
          </button>
          {event.eventbriteId && (
            <button
              type="button"
              onClick={handleSync}
              disabled={saving}
              className="bg-indigo-600 text-white px-6 py-2 rounded hover:bg-indigo-700 disabled:opacity-50"
              title="Pull latest status, dates, name, and image from Eventbrite"
            >
              Refresh from Eventbrite
            </button>
          )}
          {event.status === 'draft' && event.eventbriteId && (
            <button
              type="button"
              onClick={handlePublish}
              disabled={saving}
              className="bg-purple-600 text-white px-6 py-2 rounded hover:bg-purple-700 disabled:opacity-50"
            >
              Publish
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            disabled={saving}
            className="bg-red-600 text-white px-6 py-2 rounded hover:bg-red-700 disabled:opacity-50"
          >
            Delete
          </button>
        </div>
      </form>

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-lg shadow-xl max-w-md w-full">
            <h2 className="text-lg font-bold mb-2">Confirm Delete</h2>
            <p className="mb-4 text-sm text-gray-700">
              Delete this event? This will attempt to cancel then delete on Eventbrite and mark the local record as deleted.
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
                {saving ? 'Working...' : 'Delete Event'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
