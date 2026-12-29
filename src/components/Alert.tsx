'use client';

import { useEffect } from 'react';

type AlertProps = {
  type: 'success' | 'error' | 'info';
  message: string | null;
  onDismiss?: () => void;
  autoHideMs?: number;
  children?: React.ReactNode;
};

/**
 * Accessible alert banner.
 * - Errors use role="alert" + aria-live="assertive" and never auto-hide (callers pass autoHideMs={0}).
 * - Success/info use role="status" + aria-live="polite" and may auto-hide.
 * - Escape key dismisses when onDismiss is provided.
 * - Children (e.g. tax-settings manage links) stay visible and actionable inside the alert.
 */
export default function Alert({ type, message, onDismiss, autoHideMs = 5000, children }: AlertProps) {
  // Only auto-hide non-error alerts when a positive timeout is given
  const shouldAutoHide = type !== 'error' && !!message && !!onDismiss && !!autoHideMs;

  useEffect(() => {
    if (!shouldAutoHide) return;
    const t = setTimeout(onDismiss!, autoHideMs);
    return () => clearTimeout(t);
  }, [shouldAutoHide, onDismiss, autoHideMs]);

  // Keyboard dismiss (Escape)
  useEffect(() => {
    if (!message || !onDismiss) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [message, onDismiss]);

  if (!message) return null;

  const styles = {
    success: 'bg-green-50 border-green-400 text-green-800',
    error: 'bg-red-50 border-red-400 text-red-800',
    info: 'bg-blue-50 border-blue-400 text-blue-800',
  }[type];

  const role = type === 'error' ? 'alert' : 'status';
  const ariaLive = type === 'error' ? 'assertive' : 'polite';

  return (
    <div
      className={`mb-4 p-3 border-l-4 rounded ${styles} relative`}
      role={role}
      aria-live={ariaLive}
      aria-atomic="true"
    >
      <div className="flex justify-between items-start gap-2">
        <div className="flex-1">
          <p className="font-medium">{message}</p>
          {/* Children remain fully interactive (tax manage buttons, login links, etc.) */}
          {children}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="text-current opacity-70 hover:opacity-100 text-lg leading-none focus:outline-none focus:ring-2 focus:ring-current rounded"
            aria-label="Dismiss alert"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}
