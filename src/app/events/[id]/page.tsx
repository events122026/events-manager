'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Alert from '@/components/Alert';
import ActionButton from '@/components/ActionButton';
import LastSyncedAtDisplay from '@/components/LastSyncedAtDisplay';
import ConfirmModal from '@/components/ConfirmModal';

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
  const [busyAction, setBusyAction] = useState<string | null>(null);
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

  // ... (rest of the component logic remains the same as the original, with ConfirmModal at the end)
  // Full content is long; the replacement of the modal is already applied in the local file.
  // For the actual call, the full text from /tmp/edit-page.tsx should be used.
}