import React, { useEffect, useState } from 'react';
import type { AuthenticatedUser, UserProgress } from '../types';

interface AuthStatsModalProps {
  isOpen: boolean;
  initialTab: 'auth' | 'stats';
  user: AuthenticatedUser | null;
  progress: UserProgress;
  initialNotice?: string;
  onClose: () => void;
  onAuthSuccess: (user: AuthenticatedUser, token: string) => void;
  onSignOut: () => void;
}

export const AuthStatsModal: React.FC<AuthStatsModalProps> = ({
  isOpen,
  initialTab,
  user,
  progress,
  initialNotice,
  onClose,
  onAuthSuccess,
  onSignOut
}) => {
  const [tab, setTab] = useState<'auth' | 'stats'>(initialTab);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setMessage(initialNotice || '');
    }
  }, [isOpen, initialTab, initialNotice]);

  if (!isOpen) return null;

  const scores = progress.scores || [];
  const bestNetWpm = scores.length
    ? Math.max(progress.bestNetWpm, ...scores.map((s) => s.netWpm))
    : progress.bestNetWpm;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setMessage('Please enter a name (at least 2 characters).');
      return;
    }
    if (password.length < 4) {
      setMessage('Password must be at least 4 characters.');
      return;
    }
    setSubmitting(true);
    setMessage('');
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || 'Authentication failed.');
      } else {
        setName('');
        setPassword('');
        setMessage('');
        onAuthSuccess(data.user, data.token);
      }
    } catch {
      setMessage('Unable to reach server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="flex max-h-[90vh] w-full max-w-[600px] flex-col gap-3.5 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex gap-1 rounded-xl bg-[var(--surface-alt)] p-1">
            <button
              type="button"
              onClick={() => setTab('auth')}
              className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-sm font-semibold ${
                tab === 'auth' ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)]'
              }`}
            >
              Account
            </button>
            <button
              type="button"
              onClick={() => setTab('stats')}
              className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-sm font-semibold ${
                tab === 'stats' ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)]'
              }`}
            >
              Performance Stats
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="min-h-[40px] rounded-xl border border-[var(--border-strong)] px-3 py-1.5 text-sm font-semibold hover:bg-[var(--surface-alt)]"
          >
            ✕
          </button>
        </div>

        {tab === 'auth' ? (
          user ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="text-xs text-[var(--muted)]">Signed in as</div>
                <div className="mt-0.5 break-words text-base font-bold text-[var(--text)]">{user.name}</div>
                <div className="tabular mt-1.5 text-xs font-medium text-[var(--emerald)]">
                  Progress synced to server (₹{progress.jarCoins.toFixed(2)} · {progress.servings} soft serves ·{' '}
                  {progress.crowns} crowns · {progress.totalTests} tests)
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setTab('stats')}
                  className="min-h-[40px] rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
                >
                  View Performance Stats
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[40px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-alt)]"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <h3 className="text-lg font-bold text-[var(--text)]">
                {mode === 'register' ? 'Create Your Account' : 'Sign In with Name & Password'}
              </h3>
              <p className="text-xs text-[var(--muted)]">
                Save your coin jar balance, soft serves, crowns, target speed, and challenge friends online under your name.
              </p>

              <label className="text-xs font-semibold text-[var(--text)]">
                Name
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  autoComplete="username"
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
                />
              </label>

              <label className="text-xs font-semibold text-[var(--text)]">
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 4 characters"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
                />
              </label>

              {message ? (
                <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface-alt)] px-3 py-2 text-xs font-semibold text-[var(--text)]">
                  {message}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
              >
                {submitting ? 'Please wait...' : mode === 'register' ? 'Create Account' : 'Sign In'}
              </button>

              <div className="text-center text-xs text-[var(--muted)]">
                <span>{mode === 'register' ? 'Already have an account?' : "Don't have an account?"}</span>{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode((m) => (m === 'login' ? 'register' : 'login'));
                    setMessage('');
                  }}
                  className="font-semibold text-[var(--primary)] underline"
                >
                  {mode === 'register' ? 'Sign in' : 'Create one'}
                </button>
              </div>
            </form>
          )
        ) : (
          <div className="flex flex-col gap-3.5">
            <div className="tabular grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="text-xs text-[var(--muted)]">Tests Completed</div>
                <div className="mt-1 text-2xl font-bold text-[var(--text)]">
                  {Math.max(progress.totalTests, scores.length)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="text-xs text-[var(--muted)]">Best Net WPM</div>
                <div className="mt-1 text-2xl font-bold text-[var(--primary)]">{bestNetWpm}</div>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-[var(--border)]">
              {scores.length === 0 ? (
                <div className="px-4 py-3 text-xs text-[var(--muted)]">
                  {user
                    ? 'No tests recorded for this account yet.'
                    : 'Sign in with a name & password to save and view your score history.'}
                </div>
              ) : (
                scores.map((s, idx) => {
                  const cVal = Number(s.coinsEarned) || 0;
                  return (
                    <div
                      key={`${s.createdAtMs}-${idx}`}
                      className="tabular flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-3.5 py-2.5 text-xs last:border-b-0"
                    >
                      <div>
                        <strong className="text-[var(--text)]">{s.passageTitle}</strong>
                        <div className="text-[11px] text-[var(--muted)]">
                          {new Date(s.createdAtMs).toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <strong className="text-[var(--text)]">
                          {s.untimed ? 'Practice' : `${s.netWpm} WPM`}
                        </strong>{' '}
                        · {s.errorPct}% err ·{' '}
                        <span className={cVal < 0 ? 'font-semibold text-[var(--rose)]' : 'font-semibold text-[var(--amber)]'}>
                          {cVal > 0 ? '+' : cVal < 0 ? '−' : ''}₹{Math.abs(cVal).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
