'use client';

import { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** When true, the button is disabled, aria-busy, and shows loadingLabel instead of children. */
  isLoading?: boolean;
  /** Text or node shown while isLoading. Falls back to children if omitted. */
  loadingLabel?: ReactNode;
  children: ReactNode;
}

/**
 * Small reusable button that centralizes the loading / disabled / aria pattern
 * used by Publish, Refresh, Cancel, and Delete actions.
 *
 * - Sets native disabled + aria-disabled + aria-busy while isLoading.
 * - Swaps children for loadingLabel while busy.
 * - Accepts any other button props (onClick, className, type, title, etc.).
 * - Additional disabled prop is OR-ed with isLoading so callers can disable
 *   sibling buttons while any action is in progress.
 */
export default function ActionButton({
  isLoading = false,
  loadingLabel,
  children,
  className = '',
  type = 'button',
  disabled,
  ...props
}: ActionButtonProps) {
  const loading = !!isLoading;
  const isDisabled = loading || !!disabled;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-disabled={isDisabled}
      aria-busy={loading}
      className={className}
      {...props}
    >
      {loading && loadingLabel != null ? loadingLabel : children}
    </button>
  );
}
