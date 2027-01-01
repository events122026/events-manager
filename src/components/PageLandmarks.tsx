import { ReactNode } from 'react';

interface PageLandmarksProps {
  /** Content to place inside the <header> element. Optional. */
  header?: ReactNode;
  /** Optional className for the <header> element. */
  headerClassName?: string;
  /** Content to place inside the <main id="main-content"> element. */
  children: ReactNode;
}

/**
 * Reusable landmarks wrapper for consistent skip-to-main + header + main a11y pattern.
 * Renders the skip link (sr-only until focused) followed by optional <header> and <main id="main-content">.
 * Does not impose outer layout wrappers — pages supply their own container divs around or inside as needed.
 * Exact classes and behavior match the previous inline markup on list / create / edit / login pages.
 */
export default function PageLandmarks({ header, headerClassName, children }: PageLandmarksProps) {
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-4 focus:left-4 focus:bg-white focus:px-4 focus:py-2 focus:rounded focus:shadow-lg focus:ring-2 focus:ring-blue-500 focus:text-gray-900"
      >
        Skip to main content
      </a>
      {header != null && (
        <header className={headerClassName}>{header}</header>
      )}
      <main id="main-content">{children}</main>
    </>
  );
}
