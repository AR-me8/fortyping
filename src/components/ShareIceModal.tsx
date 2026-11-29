import React, { useEffect, useState } from 'react';
import type { AccountSummary } from '../types';

interface ShareIceModalProps {
  isOpen: boolean;
  servings: number;
  token: string | null;
  onClose: () => void;
  onShareWithUser: (recipientKey: string) => Promise<void>;
}

export const ShareIceModal: React.FC<ShareIceModalProps> = ({
  isOpen,
  servings,
  token,
  onClose,
  onShareWithUser
}) => {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<AccountSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !token) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(query)}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        if (!cancelled) {
          if (!res.ok) setError(data.error || 'Could not load users.');
          else setUsers(data.users || []);
        }
      } catch {
        if (!cancelled) setError('Network error while searching users.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, query, token]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="flex max-h-[88vh] w-full max-w-[500px] flex-col gap-3.5 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-[var(--text)]">🎁 Share Soft Serve</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="min-h-[40px] rounded-xl border border-[var(--border-strong)] px-3 py-1.5 text-sm font-semibold hover:bg-[var(--surface-alt)]"
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-[var(--muted)]">
          Choose a user by name to send <strong>1 soft serve</strong> from your collection (remaining:{' '}
          <strong>{servings}</strong>).
        </p>

        <label className="text-xs font-semibold text-[var(--text)]">
          Search by Name
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type recipient name..."
            className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          />
        </label>

        {error ? (
          <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="overflow-hidden rounded-xl border border-[var(--border)]">
          {loading ? (
            <div className="px-4 py-3 text-xs text-[var(--muted)]">Searching accounts...</div>
          ) : users.length === 0 ? (
            <div className="px-4 py-3 text-xs text-[var(--muted)]">
              {query.trim() ? 'No matching users found.' : 'No other registered accounts found yet.'}
            </div>
          ) : (
            users.map((u) => (
              <div
                key={u.nameKey}
                className="tabular flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-3.5 py-2.5 text-xs last:border-b-0"
              >
                <div>
                  <strong className="text-sm text-[var(--text)]">{u.name}</strong>
                  <div className="text-[11px] text-[var(--muted)]">Soft Serves: {u.servings}</div>
                </div>
                <button
                  type="button"
                  disabled={busyKey === u.nameKey || servings <= 0}
                  onClick={async () => {
                    setBusyKey(u.nameKey);
                    setError('');
                    try {
                      await onShareWithUser(u.nameKey);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Failed to send soft serve.');
                    } finally {
                      setBusyKey(null);
                    }
                  }}
                  className="min-h-[38px] rounded-xl bg-[var(--rose)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--rose-hover)] disabled:opacity-60"
                >
                  {busyKey === u.nameKey ? 'Sending...' : 'Send 1 Soft Serve 🍦'}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
