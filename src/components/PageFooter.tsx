/**
 * Reusable footer landmark for consistent a11y.
 * Renders a <footer> with the health-check link matching the previous inline markup on the events list page.
 * Exact classes and behavior are preserved. Uses ExternalLink for consistent new-tab a11y.
 */
import ExternalLink from '@/components/ExternalLink';

export default function PageFooter() {
  return (
    <footer className="mt-8 text-center text-xs text-gray-500">
      <ExternalLink
        href="/api/health"
        aria-label="Health check (opens in a new tab)"
        className="hover:underline"
      >
        Health check
      </ExternalLink>
    </footer>
  );
}
