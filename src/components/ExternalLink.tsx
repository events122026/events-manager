'use client';

import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { buildExternalLinkA11y } from '../lib/a11y/external-link';

/**
 * Reusable external link that always opens in a new tab with consistent a11y.
 * - Sets target="_blank" and rel="noopener noreferrer"
 * - Constructs aria-label by appending " (opens in a new tab)" to a base label (from aria-label prop, or children text) if not already present
 * - Sets matching title by default (can be overridden)
 * - Forwards other standard anchor props (className, onClick, etc.)
 *
 * Visible text, styling, and destinations remain the caller's responsibility.
 * Pure logic lives in src/lib/a11y/external-link.ts (unit-tested).
 */
type ExternalLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  children: ReactNode;
};

export default function ExternalLink({
  children,
  href,
  className,
  'aria-label': ariaLabelProp,
  title,
  ...rest
}: ExternalLinkProps) {
  const { ariaLabel, title: finalTitle } = buildExternalLinkA11y({
    children,
    ariaLabel: ariaLabelProp,
    title,
  });

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      title={finalTitle}
      className={className}
      {...rest}
    >
      {children}
    </a>
  );
}
