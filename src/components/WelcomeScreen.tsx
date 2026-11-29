import React, { useRef, useState } from 'react';
import type { AuthenticatedUser, ChallengeRoom, PlacedBadge, UserProgress } from '../types';
import { formatTime } from '../utils/typingEngine';
import { CoinDropLayer } from './CoinDropLayer';

interface WelcomeScreenProps {
  user: AuthenticatedUser | null;
  progress: UserProgress;
  incomingChallenges: ChallengeRoom[];
  onGoPractice: () => void;
  onGoChallenge: () => void;
  onGoIceCream: () => void;
  onOpenShare: () => void;
  onOpenAuth: () => void;
  onOpenStats: () => void;
  onToggleTheme: () => void;
  onToggleSaveIce: () => void;
  onAcceptChallenge: (room: ChallengeRoom) => void;
  onDeclineChallenge: (roomId: string) => void;
  onDismissGift: () => void;
  onPlaceBadge: (type: 'crown' | 'icecream') => void;
  onRemovePlacedBadge: (badge: PlacedBadge) => void;
  onUpdatePlacedBadges: (badges: PlacedBadge[]) => void;
  onSellCrown: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  user,
  progress,
  incomingChallenges,
  onGoPractice,
  onGoChallenge,
  onGoIceCream,
  onOpenShare,
  onOpenAuth,
  onOpenStats,
  onToggleTheme,
  onToggleSaveIce,
  onAcceptChallenge,
  onDeclineChallenge,
  onDismissGift,
  onPlaceBadge,
  onRemovePlacedBadge,
  onUpdatePlacedBadges,
  onSellCrown
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [sellCoinKey, setSellCoinKey] = useState(0);

  const iceEnabled = progress.saveForIceCream !== false;
  const firstInvite = incomingChallenges[0] || null;
  const firstGift = progress.notifications?.[0] || null;

  const handleSellCrownClick = () => {
    onSellCrown();
    setSellCoinKey((k) => k + 1);
  };

  return (
    <div
      ref={containerRef}
      className="relative mx-auto flex min-h-screen max-w-[1180px] flex-col px-6 py-5"
    >
      {/* Draggable placed badges layer */}
      <div className="pointer-events-none absolute inset-0 z-25 overflow-hidden">
        {progress.placedBadges.map((badge) => (
          <div
            key={badge.id}
            style={{ left: `${badge.xPct}%`, top: `${badge.yPct}%` }}
            title="Drag to move anywhere on Home screen"
            onPointerDown={(e) => {
              e.preventDefault();
              const el = e.currentTarget;
              el.setPointerCapture(e.pointerId);
              setDraggingId(badge.id);
              const rect = containerRef.current?.getBoundingClientRect();
              if (!rect) return;

              let latestX = badge.xPct;
              let latestY = badge.yPct;

              const onMove = (ev: PointerEvent) => {
                latestX = Math.round(Math.max(6, Math.min(94, ((ev.clientX - rect.left) / rect.width) * 100)) * 10) / 10;
                latestY = Math.round(Math.max(6, Math.min(94, ((ev.clientY - rect.top) / rect.height) * 100)) * 10) / 10;
                el.style.left = `${latestX}%`;
                el.style.top = `${latestY}%`;
              };
              const onUp = () => {
                setDraggingId(null);
                el.removeEventListener('pointermove', onMove);
                el.removeEventListener('pointerup', onUp);
                el.removeEventListener('pointercancel', onUp);
                onUpdatePlacedBadges(
                  progress.placedBadges.map((b) =>
                    b.id === badge.id ? { ...b, xPct: latestX, yPct: latestY } : b
                  )
                );
              };
              el.addEventListener('pointermove', onMove);
              el.addEventListener('pointerup', onUp);
              el.addEventListener('pointercancel', onUp);
            }}
            className={`pointer-events-auto absolute inline-flex -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none select-none items-center gap-1.5 rounded-full border-[1.5px] border-[var(--amber-border)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-bold shadow-md ${
              draggingId === badge.id ? 'z-40 scale-105 cursor-grabbing' : ''
            }`}
          >
            <span>{badge.type === 'crown' ? '👑 Crown' : '🍦 Soft Serve'}</span>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onRemovePlacedBadge(badge)}
              aria-label="Return badge to inventory"
              className="px-1 text-xs leading-none text-[var(--muted)] hover:text-[var(--rose)]"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      {/* Top utility bar */}
      <div className="relative z-20 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onToggleSaveIce}
          aria-pressed={iceEnabled}
          className={`min-h-[44px] whitespace-nowrap rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
            iceEnabled
              ? 'border-[var(--amber-border)] bg-[var(--amber-bg)] text-[var(--text)]'
              : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-alt)]'
          }`}
        >
          {iceEnabled ? '🍦 Save for Ice Cream: ON' : '🍦 Save for Ice Cream: OFF'}
        </button>

        {user ? (
          <button
            type="button"
            onClick={onOpenStats}
            className="min-h-[44px] whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-alt)]"
          >
            Performance Stats
          </button>
        ) : null}

        <button
          type="button"
          onClick={onOpenAuth}
          className="min-h-[44px] whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-alt)]"
        >
          {user ? `Account: ${user.name}` : 'Account Login'}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="min-h-[44px] whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-alt)]"
        >
          {progress.isDark ? '☀ Light Mode' : '🌙 Dark Mode'}
        </button>
      </div>

      {/* Incoming challenge invite */}
      {firstInvite ? (
        <div
          role="alert"
          className="relative z-20 mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-blue-500/35 bg-blue-600/10 px-4 py-2.5 text-xs font-semibold text-[var(--text)]"
        >
          <span>
            🏆 {firstInvite.hostName} challenged you to a typing race (&ldquo;{firstInvite.passage.title}&rdquo;,{' '}
            {formatTime(firstInvite.durationSeconds)})!
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onAcceptChallenge(firstInvite)}
              className="min-h-[36px] rounded-xl bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)]"
            >
              Accept Race
            </button>
            <button
              type="button"
              onClick={() => onDeclineChallenge(firstInvite.id)}
              className="min-h-[36px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold hover:bg-[var(--surface-alt)]"
            >
              Decline
            </button>
          </div>
        </div>
      ) : null}

      {/* Gift notification */}
      {firstGift ? (
        <div className="relative z-20 mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-500/45 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-[var(--text)]">
          <span>{firstGift}</span>
          <button
            type="button"
            onClick={onDismissGift}
            className="min-h-[34px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold hover:bg-[var(--surface-alt)]"
          >
            OK
          </button>
        </div>
      ) : null}

      {/* Main welcome split */}
      <main className="relative z-10 my-auto grid grid-cols-1 items-center gap-10 py-8 lg:grid-cols-[1.2fr_0.9fr]">
        <div>
          <h1
            className="font-display mb-6 text-[clamp(2rem,4.4vw,3.5rem)] font-bold leading-[1.08] text-[var(--text)]"
            style={{ textWrap: 'balance' }}
          >
            Master the JCA Typing Exam. Earn Your Soft Serve.
          </h1>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onGoPractice}
              className="min-h-[48px] whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-semibold text-white hover:bg-[var(--primary-hover)]"
            >
              Typing Practice
            </button>

            <button
              type="button"
              onClick={onGoChallenge}
              className="min-h-[48px] whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-semibold text-white hover:bg-[var(--primary-hover)]"
            >
              🏆 Challenge
            </button>

            <button
              type="button"
              onClick={onGoIceCream}
              className="min-h-[48px] whitespace-nowrap rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)] px-6 py-3 text-base font-semibold text-[var(--text)] hover:opacity-90"
            >
              Ice Cream
            </button>

            {progress.servings > 0 ? (
              <button
                type="button"
                onClick={onOpenShare}
                className="min-h-[48px] whitespace-nowrap rounded-xl bg-[var(--rose)] px-5 py-3 text-[15px] font-semibold text-white hover:bg-[var(--rose-hover)]"
              >
                🎁 Share Ice Cream
              </button>
            ) : null}
          </div>

          <div className="relative mt-5 flex flex-col gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
            <CoinDropLayer
              triggerKey={sellCoinKey}
              amount={3.0}
              soundEnabled={progress.soundEnabled}
              startY={-40}
              endY={54}
              centerPct={42}
              spreadPct={8}
            />
            <div className="tabular flex flex-wrap items-center gap-3 text-[13px] text-[var(--muted)]">
              <span>
                Target Level: <strong className="text-[var(--primary)]">{progress.targetWpm} WPM</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Coins: <strong className="text-[var(--amber)]">₹{progress.jarCoins.toFixed(2)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                👑 Crowns: <strong className="text-[var(--text)]">{progress.crowns}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                🍦 Soft Serves: <strong className="text-[var(--rose)]">{progress.servings}</strong>
              </span>
            </div>

            {progress.crowns > 0 || progress.servings > 0 ? (
              <div className="flex flex-wrap gap-2">
                {progress.crowns > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onPlaceBadge('crown')}
                      className="min-h-[36px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-[13px] font-semibold hover:bg-[var(--surface-alt)]"
                    >
                      👑 Keep Crown on Home
                    </button>
                    <button
                      type="button"
                      onClick={handleSellCrownClick}
                      className="min-h-[36px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-[13px] font-semibold hover:bg-[var(--surface-alt)]"
                    >
                      💰 Sell 1 Crown (+₹3.00)
                    </button>
                  </>
                ) : null}
                {progress.servings > 0 ? (
                  <button
                    type="button"
                    onClick={() => onPlaceBadge('icecream')}
                    className="min-h-[36px] rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)] px-3 py-1.5 text-[13px] font-semibold hover:opacity-90"
                  >
                    🍦 Keep Ice Cream on Home
                  </button>
                ) : null}
              </div>
            ) : null}

            {progress.placedBadges.length > 0 ? (
              <div className="text-xs text-[var(--muted)]">
                Tip: Drag placed Crown or Soft Serve badges anywhere on this screen, or click ✕ to return them.
              </div>
            ) : null}
          </div>

          {!iceEnabled ? (
            <p className="mt-3.5 text-sm text-[var(--muted)]">
              Saving for Ice Cream is currently <strong>OFF</strong> — typing rounds will not add or deduct ₹.
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)]">
          <svg viewBox="0 0 360 260" className="w-full max-w-[340px]" aria-label="Typewriter and soft serve illustration">
            <circle cx="180" cy="130" r="105" fill="var(--surface-alt)" />
            <g transform="translate(46, 78)">
              <rect width="142" height="104" rx="14" fill="#1e293b" />
              <rect x="6" y="6" width="130" height="92" rx="10" fill="#334155" />
              <rect x="14" y="16" width="24" height="22" rx="5" fill="#f8fafc" />
              <text x="26" y="31" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">J</text>
              <rect x="44" y="16" width="24" height="22" rx="5" fill="#f8fafc" />
              <text x="56" y="31" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">C</text>
              <rect x="74" y="16" width="24" height="22" rx="5" fill="#f8fafc" />
              <text x="86" y="31" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">A</text>
              <rect x="104" y="16" width="24" height="22" rx="5" fill="#dbeafe" />
              <text x="116" y="30" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1d4ed8">35+</text>
              <rect x="24" y="70" width="94" height="18" rx="5" fill="#f8fafc" />
            </g>
            <g transform="translate(215, 42)">
              <path d="M28 118 L72 118 L50 194 Z" fill="#d97706" stroke="#92400e" strokeWidth="2.5" />
              <rect x="20" y="96" width="60" height="24" rx="12" fill="#ffe4e6" stroke="#fda4af" strokeWidth="2" />
              <rect x="26" y="76" width="48" height="22" rx="11" fill="#ffe4e6" stroke="#fda4af" strokeWidth="2" />
              <rect x="33" y="57" width="34" height="20" rx="10" fill="#ffe4e6" stroke="#fda4af" strokeWidth="2" />
              <path d="M50 38 C56 46,58 55,50 58 C42 58,44 47,50 38 Z" fill="#fff1f2" stroke="#fda4af" strokeWidth="2" />
            </g>
            <circle cx="185" cy="196" r="14" fill="#fbbf24" stroke="#b45309" strokeWidth="2" />
            <text x="185" y="200" textAnchor="middle" fontSize="11" fontWeight="700" fill="#78350f">₹</text>
          </svg>
        </div>
      </main>
    </div>
  );
};
