'use client';

import { ReactNode, useEffect, useRef } from 'react';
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
 * - Basic dialog a11y: role="dialog", aria-modal, labelledby/describedby,
 *   Escape to dismiss, initial focus on Cancel, restore previous focus.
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
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    // Save currently focused element so we can restore it on close
    previousActiveElement.current = document.activeElement as HTMLElement | null;

    // Focus the Cancel button so keyboard users land inside the dialog
    cancelButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      // Restore previous focus when the modal closes
      previousActiveElement.current?.focus?.();
    };
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-message"
        className="bg-white p-6 rounded-lg shadow-xl max-w-md w-full"
      >
        <h2 id="confirm-modal-title" className="text-lg font-bold mb-2">
          {title}
        </h2>
        <p id="confirm-modal-message" className="mb-4 text-sm text-gray-700">
          {message}
        </p>
        <div className="flex justify-end gap-2">
          <button
            ref={cancelButtonRef}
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
