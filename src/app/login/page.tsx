'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Alert from '@/components/Alert';
import ActionButton from '@/components/ActionButton';

export default function LoginPage() {
  const [secret, setSecret] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus the input when an error appears so screen readers and keyboard users can retry easily
  useEffect(() => {
    if (error && inputRef.current) {
      inputRef.current.focus();
    }
  }, [error]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ secret }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }
      router.push('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-4 focus:left-4 focus:bg-white focus:px-4 focus:py-2 focus:rounded focus:shadow-lg focus:ring-2 focus:ring-blue-500 focus:text-gray-900"
      >
        Skip to main content
      </a>
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md border border-gray-200">
          <header className="mb-6">
            <h1 className="text-2xl font-bold text-center">Admin Login</h1>
          </header>
          <main id="main-content">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="secret" className="block text-sm font-medium text-gray-700 mb-1">
                  Secret
                </label>
                <input
                  ref={inputRef}
                  id="secret"
                  type="password"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  required
                  autoFocus
                  aria-invalid={!!error}
                  aria-describedby={error ? 'login-error' : undefined}
                  className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter admin secret"
                />
              </div>
              <Alert
                type="error"
                message={error}
                onDismiss={() => setError(null)}
                autoHideMs={0}
              />
              <ActionButton
                type="submit"
                isLoading={loading}
                loadingLabel="Signing in..."
                disabled={!secret.trim()}
                className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50"
              >
                Sign in
              </ActionButton>
            </form>
            <p className="mt-4 text-xs text-gray-500 text-center">
              Uses the existing ADMIN_API_SECRET cookie auth. No secrets are stored in the UI.
            </p>
          </main>
        </div>
      </div>
    </>
  );
}
