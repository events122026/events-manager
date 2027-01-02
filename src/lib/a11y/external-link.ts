/**
 * Pure helper for ExternalLink a11y attributes.
 * Constructs aria-label (appends " (opens in a new tab)" when deriving from string children,
 * stripping trailing ↗) and title (defaults to aria-label).
 *
 * No React dependency. Used by ExternalLink component.
 */
export function buildExternalLinkA11y(options: {
  children?: unknown;
  ariaLabel?: string;
  title?: string;
}): { ariaLabel?: string; title?: string } {
  let ariaLabel = options.ariaLabel;
  if (!ariaLabel) {
    const text =
      typeof options.children === 'string'
        ? options.children.replace(/\s*↗\s*$/, '').trim()
        : '';
    if (text) {
      ariaLabel = `${text} (opens in a new tab)`;
    }
  }
  const finalTitle = options.title ?? ariaLabel;
  return { ariaLabel, title: finalTitle };
}
