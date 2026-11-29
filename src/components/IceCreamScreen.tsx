import React, { useEffect, useState } from 'react';
import type { UserProgress } from '../types';
import { FIXED_PRICE } from '../utils/typingEngine';
import { CoinDropLayer } from './CoinDropLayer';

interface IceCreamScreenProps {
  progress: UserProgress;
  pendingCoinDrop: number;
  onClearPendingCoinDrop: () => void;
  onBack: () => void;
  onToggleSaveIce: () => void;
  onSetTargetWpm: (wpm: number) => void;
  onBuySoftServe: () => boolean;
  onOpenShare: () => void;
  onStartTypingRound: () => void;
}

export const IceCreamScreen: React.FC<IceCreamScreenProps> = ({
  progress,
  pendingCoinDrop,
  onClearPendingCoinDrop,
  onBack,
  onToggleSaveIce,
  onSetTargetWpm,
  onBuySoftServe,
  onOpenShare,
  onStartTypingRound
}) => {
  const [targetInput, setTargetInput] = useState(progress.targetWpm);
  const [feedback, setFeedback] = useState('');
  const [coinTriggerKey, setCoinTriggerKey] = useState(0);
  const [dropAmount, setDropAmount] = useState(0);
  const [jarBumping, setJarBumping] = useState(false);
  const [conePopping, setConePopping] = useState(false);

  useEffect(() => {
    setTargetInput(progress.targetWpm);
  }, [progress.targetWpm]);

  useEffect(() => {
    if (pendingCoinDrop > 0) {
      setDropAmount(pendingCoinDrop);
      setCoinTriggerKey((k) => k + 1);
      onClearPendingCoinDrop();
    }
  }, [pendingCoinDrop, onClearPendingCoinDrop]);

  const iceEnabled = progress.saveForIceCream !== false;
  const pct = Math.min(100, Math.round((progress.jarCoins / FIXED_PRICE) * 100));
  const scaleRef = 15;
  const fillPct = Math.min(92, Math.round((progress.jarCoins / scaleRef) * 92));
  const fillH = (fillPct / 100) * 175;
  const coinCount =
    progress.jarCoins <= 0 ? 0 : Math.min(36, Math.max(1, Math.round(progress.jarCoins * 2)));

  const handleBuy = () => {
    const ok = onBuySoftServe();
    if (ok) {
      setConePopping(false);
      setTimeout(() => setConePopping(true), 10);
      setFeedback(`Purchased 1 Soft Serve for ₹${FIXED_PRICE.toFixed(2)}!`);
    } else {
      setFeedback(`Need ₹${(FIXED_PRICE - progress.jarCoins).toFixed(2)} more to buy a soft serve.`);
    }
  };

  const handleSetTarget = () => {
    const val = Math.max(10, Math.min(150, Math.round(Number(targetInput) || 35)));
    setTargetInput(val);
    onSetTargetWpm(val);
    setFeedback(`Target speed level updated to ${val} WPM.`);
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-[1180px] flex-col px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)] pb-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-alt)]"
        >
          ← Back to Welcome
        </button>

        <div className="tabular flex flex-wrap items-center gap-3.5 text-sm text-[var(--muted)]">
          <button
            type="button"
            onClick={onToggleSaveIce}
            aria-pressed={iceEnabled}
            className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold ${
              iceEnabled
                ? 'border-[var(--amber-border)] bg-[var(--amber-bg)] text-[var(--text)]'
                : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)]'
            }`}
          >
            {iceEnabled ? '🍦 Save for Ice Cream: ON' : '🍦 Save for Ice Cream: OFF'}
          </button>
          <span>
            Jar: <strong className="text-[var(--amber)]">₹{progress.jarCoins.toFixed(2)}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Soft Serves: <strong className="text-[var(--rose)]">{progress.servings}</strong>
          </span>
        </div>
      </div>

      <div className="mt-4">
        <h1 className="font-display text-[clamp(2rem,4vw,2.6rem)] font-bold text-[var(--text)]">Ice Cream</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Save Indian Rupees (₹) by reaching your Target Speed Level in typing rounds, then buy or share soft serves.
        </p>
        {!iceEnabled ? (
          <div className="mt-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-alt)] px-3.5 py-2.5 text-xs">
            Saving for Ice Cream is currently <strong>disabled (OFF)</strong>. Switch it back ON above to add or deduct ₹ from typing rounds.
          </div>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Coin Jar Card */}
        <section className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--text)]">Savings Coin Jar</h2>
              <p className="text-xs text-[var(--muted)]">Coins stack inside as you hit your target WPM level</p>
            </div>
            <div className="tabular text-right">
              <div className="text-2xl font-bold text-[var(--amber)]">₹{progress.jarCoins.toFixed(2)}</div>
              <div className="text-xs text-[var(--muted)]">INR saved</div>
            </div>
          </div>

          <div className="relative my-3 flex min-h-[230px] items-center justify-center">
            <CoinDropLayer
              triggerKey={coinTriggerKey}
              amount={dropAmount}
              soundEnabled={progress.soundEnabled}
              startY={-42}
              endY={Math.max(105, Math.round(178 - Math.min(6, Math.ceil(coinCount / 6)) * 12))}
              centerPct={48}
              spreadPct={7}
              onImpact={() => {
                setJarBumping(false);
                setTimeout(() => setJarBumping(true), 10);
              }}
            />

            <svg
              viewBox="0 0 260 280"
              className={`h-[220px] w-[205px] overflow-visible ${jarBumping ? 'jar-bump' : ''}`}
              aria-label="Savings coin jar"
            >
              <defs>
                <clipPath id="jarClip">
                  <rect x="48" y="64" width="164" height="186" rx="26" />
                </clipPath>
              </defs>
              <rect x="74" y="26" width="112" height="18" rx="6" fill="#94a3b8" stroke="#475569" strokeWidth="2.5" />
              <rect x="66" y="42" width="128" height="14" rx="5" fill="#cbd5e1" stroke="#475569" strokeWidth="2.5" />
              <rect
                x="46"
                y="60"
                width="168"
                height="194"
                rx="28"
                fill="rgba(148,163,184,0.14)"
                stroke="#64748b"
                strokeWidth="3"
              />
              <g clipPath="url(#jarClip)">
                <rect x="48" y={250 - fillH} width="164" height={fillH + 10} fill="#f59e0b" opacity="0.24" />
                {Array.from({ length: coinCount }).map((_, i) => {
                  const row = Math.floor(i / 6);
                  const col = i % 6;
                  const x = 68 + col * 24 + (row % 2 === 0 ? 4 : -4);
                  const y = 232 - row * 19;
                  const rot = ((i * 37) % 24) - 12;
                  return (
                    <g key={i} transform={`translate(${x},${y}) rotate(${rot})`}>
                      <ellipse cx="0" cy="0" rx="13" ry="11" fill="#fbbf24" stroke="#92400e" strokeWidth="1.8" />
                      <text x="0" y="3.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="#78350f">
                        ₹
                      </text>
                    </g>
                  );
                })}
              </g>
              <path d="M64 82 L64 232" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.45" />
            </svg>
          </div>

          <div className="tabular">
            <div className="flex justify-between text-xs text-[var(--muted)]">
              <span>Goal progress toward 1 soft serve (₹{FIXED_PRICE.toFixed(2)})</span>
              <span>{pct}%</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--surface-alt)]">
              <div className="h-full bg-amber-500 transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </section>

        {/* Soft Serve Parlor Card */}
        <section className="flex flex-col justify-between gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--text)]">Soft Serve Parlor</h2>
              <p className="text-xs text-[var(--muted)]">
                Fixed soft serve price; coins rise or drop by your Target Level
              </p>
            </div>
            <div className="tabular text-right">
              <div className="text-2xl font-bold text-[var(--rose)]">₹{FIXED_PRICE.toFixed(2)}</div>
              <div className="text-xs text-[var(--muted)]">fixed price (INR)</div>
            </div>
          </div>

          <div className="flex justify-center">
            <div className={conePopping ? 'cone-pop' : ''}>
              <svg viewBox="0 0 180 200" className="h-[140px] w-[128px]" aria-label="Soft serve cone">
                <path d="M54 106 L126 106 L90 190 Z" fill="#f59e0b" stroke="#92400e" strokeWidth="3" strokeLinejoin="round" />
                <rect x="44" y="84" width="92" height="26" rx="13" fill="#ffe4e6" stroke="#fb7185" strokeWidth="2.5" />
                <rect x="52" y="61" width="76" height="25" rx="12.5" fill="#ffe4e6" stroke="#fb7185" strokeWidth="2.5" />
                <rect x="62" y="40" width="56" height="23" rx="11.5" fill="#ffe4e6" stroke="#fb7185" strokeWidth="2.5" />
                <path d="M90 16 C99 26,102 38,90 42 C78 42,81 28,90 16 Z" fill="#fff1f2" stroke="#fb7185" strokeWidth="2.5" />
                <circle cx="75" cy="74" r="3" fill="#f59e0b" />
                <circle cx="106" cy="96" r="3" fill="#0284c7" />
                <circle cx="72" cy="97" r="2.8" fill="#e11d48" />
              </svg>
            </div>
          </div>

          <div className="tabular flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-xs">
            <label htmlFor="input-target-wpm" className="font-semibold text-[var(--text)]">
              Target Speed Level (WPM):
            </label>
            <div className="flex items-center gap-2">
              <input
                id="input-target-wpm"
                type="number"
                min={10}
                max={150}
                value={targetInput}
                onChange={(e) => setTargetInput(Number(e.target.value))}
                className="w-[82px] rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-sm font-bold text-[var(--text)]"
              />
              <button
                type="button"
                onClick={handleSetTarget}
                className="min-h-[36px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--surface-alt)]"
              >
                Set Level
              </button>
            </div>
          </div>

          {progress.lastCoinNote ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-xs text-[var(--text)]">
              Last round: {progress.lastCoinNote}
            </div>
          ) : null}

          <div className="tabular flex flex-col gap-1.5 rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)] p-3.5 text-xs">
            <strong>Target Level Coin Rules</strong>
            <div className="flex justify-between gap-2">
              <span>Reach ≥ {progress.targetWpm} WPM</span>
              <span className="font-bold text-[var(--emerald)]">+ ₹ earned</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Below {progress.targetWpm} WPM</span>
              <span className="font-bold text-[var(--rose)]">−₹0.50</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>No Timer (Practice Mode)</span>
              <span className="font-bold text-[var(--muted)]">₹0.00</span>
            </div>
          </div>

          <div className={`grid gap-2.5 ${progress.servings > 0 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
            <button
              type="button"
              onClick={handleBuy}
              className="min-h-[44px] rounded-xl bg-[var(--rose)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--rose-hover)]"
            >
              Buy Soft Serve (₹{FIXED_PRICE.toFixed(2)})
            </button>
            {progress.servings > 0 ? (
              <button
                type="button"
                onClick={onOpenShare}
                className="min-h-[44px] rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)] px-4 py-2 text-sm font-semibold text-[var(--text)] hover:opacity-90"
              >
                🎁 Share Ice Cream
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onStartTypingRound}
            className="min-h-[44px] rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
          >
            Start Typing Round to Earn ₹
          </button>

          {feedback ? (
            <div className="rounded-xl bg-[var(--surface-alt)] px-3 py-2 text-xs font-medium text-[var(--text)]">
              {feedback}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
};
