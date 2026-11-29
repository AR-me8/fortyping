import React, { useEffect, useState } from 'react';
import type { AccountSummary } from '../types';

interface ChallengeSearchModalProps {
  isOpen: boolean;
  token: string | null;
  onClose: () => void;
  onChallengeUser: (opponentKey: string) => Promise<void>;
}

export const ChallengeSearchModal: React.FC<ChallengeSearchModalProps> = ({
  isOpen,
  token,
  onClose,
  onChallengeUser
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
      <div className="flex max-h-[88vh] w-full max-w-[540px] flex-col gap-3.5 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-[var(--text)]">🏆 Challenge a Friend</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close challenge modal"
            className="min-h-[40px] rounded-xl border border-[var(--border-strong)] px-3 py-1.5 text-sm font-semibold hover:bg-[var(--surface-alt)]"
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-[var(--muted)]">
          Search any registered user by name to send a live typing race invite across browsers and devices.
        </p>

        <label className="text-xs font-semibold text-[var(--text)]">
          Search by Name
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type your friend's name..."
            className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          />
        </label>

        {error ? (
          <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        ) : null}

        <div className="overflow-hidden rounded-xl border border-[var(--border)]">
          {loading ? (
            <div className="px-4 py-3 text-xs text-[var(--muted)]">Searching registered accounts...</div>
          ) : users.length === 0 ? (
            <div className="px-4 py-3 text-xs text-[var(--muted)]">
              {query.trim()
                ? `No registered account matches "${query.trim()}".`
                : 'No other registered accounts found yet. Ask your friend to create an account and sign in!'}
            </div>
          ) : (
            users.map((u) => (
              <div
                key={u.nameKey}
                className="tabular flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-3.5 py-2.5 text-xs last:border-b-0"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <strong className="text-sm text-[var(--text)]">{u.name}</strong>
                    <span className="text-[11px] font-medium text-[var(--muted)]">
                      {u.online ? '· Online now' : '· Offline'}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--muted)]">
                    Best: {u.bestNetWpm} WPM · 👑 {u.crowns} Crowns
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyKey === u.nameKey}
                  onClick={async () => {
                    setBusyKey(u.nameKey);
                    setError('');
                    try {
                      await onChallengeUser(u.nameKey);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Failed to create challenge.');
                    } finally {
                      setBusyKey(null);
                    }
                  }}
                  className="min-h-[38px] rounded-xl bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
                >
                  {busyKey === u.nameKey ? 'Sending...' : 'Challenge'}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
