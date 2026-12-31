'use client';

import { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** When true, the button is disabled, aria-busy, and shows loadingLabel instead of children. */
  isLoading?: boolean;
  /** Text or node shown while isLoading. Falls back to children if omitted. */
  loadingLabel?: ReactNode;
  /** When true (default), show a subtle inline spinner next to the loading content. Pure Tailwind/SVG, no extra deps. */
  showLoadingIndicator?: boolean;
  children: ReactNode;
}

/**
 * Small reusable button that centralizes the loading / disabled / aria pattern
 * used by Publish, Refresh, Cancel, and Delete actions.
 *
 * - Sets native disabled + aria-disabled + aria-busy while isLoading.
 * - Swaps children for loadingLabel while busy.
 * - Optionally shows a subtle visual loading indicator (inline spinner) when busy.
 * - Spinner respects prefers-reduced-motion (freezes via motion-reduce:animate-none).
 * - Accepts any other button props (onClick, className, type, title, etc.).
 * - Additional disabled prop is OR-ed with isLoading so callers can disable
 *   sibling buttons while any action is in progress.
 */
export default function ActionButton({
  isLoading = false,
  loadingLabel,
  showLoadingIndicator = true,
  children,
  className = '',
  type = 'button',
  disabled,
  ...props
}: ActionButtonProps) {
  const loading = !!isLoading;
  const isDisabled = loading || !!disabled;

  const content = loading && loadingLabel != null ? loadingLabel : children;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-disabled={isDisabled}
      aria-busy={loading}
      className={className}
      {...props}
    >
      {loading && showLoadingIndicator && (
        <svg
          className="inline-block animate-spin motion-reduce:animate-none h-4 w-4 mr-2 align-[-0.125em]"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          ></circle>
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          ></path>
        </svg>
      )}
      {content}
    </button>
  );
}
