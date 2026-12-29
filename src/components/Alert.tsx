'use client';

import { useEffect } from 'react';

type AlertProps = {
  type: 'success' | 'error' | 'info';
  message: string | null;
  onDismiss?: () => void;
  autoHideMs?: number;
  children?: React.ReactNode;
};

export default function Alert({ type, message, onDismiss, autoHideMs = 5000, children }: AlertProps) {
  useEffect(() => {
    if (!message || !onDismiss || !autoHideMs) return;
    const t = setTimeout(onDismiss, autoHideMs);
    return () => clearTimeout(t);
  }, [message, onDismiss, autoHideMs]);

  if (!message) return null;

  const styles = {
    success: 'bg-green-50 border-green-400 text-green-800',
    error: 'bg-red-50 border-red-400 text-red-800',
    info: 'bg-blue-50 border-blue-400 text-blue-800',
  }[type];

  return (
    <div className={`mb-4 p-3 border-l-4 rounded ${styles} relative`} role="alert">
      <div className="flex justify-between items-start gap-2">
        <div className="flex-1">
          <p className="font-medium">{message}</p>
          {children}
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="text-current opacity-70 hover:opacity-100 text-lg leading-none"
            aria-label="Dismiss"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}
