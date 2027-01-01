'use client';

import { ReactNode } from 'react';
import ActionButton from './ActionButton';

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
  loadingLabel?: ReactNode;
  confirmClassName?: string;
}

/**
 * Reusable confirmation modal used for Cancel and Delete actions
 * on the events list and edit pages.
 *
 * - Renders nothing (null) when open is false.
 * - Uses ActionButton for the confirm action so loading / disabled /
 *   aria-busy / spinner / reduced-motion behavior is preserved.
 * - Cancel button remains a plain button.
 * - Visual styling matches the previous inline modals
 *   (fixed inset-0 bg-black/50 overlay, centered white rounded shadow card).
 */
export default function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  isLoading = false,
  loadingLabel,
  confirmClassName = 'bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 disabled:opacity-50',
}: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 rounded-lg shadow-xl max-w-md w-full">
        <h2 className="text-lg font-bold mb-2">{title}</h2>
        <p className="mb-4 text-sm text-gray-700">{message}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
          >
            Cancel
          </button>
          <ActionButton
            onClick={onConfirm}
            isLoading={isLoading}
            loadingLabel={loadingLabel}
            className={confirmClassName}
          >
            {confirmLabel}
          </ActionButton>
        </div>
      </div>
    </div>
  );
}
