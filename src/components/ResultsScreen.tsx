import React, { useEffect, useState } from 'react';
import type { PacePoint, SpeedStats, UserProgress } from '../types';
import { FIXED_PRICE } from '../utils/typingEngine';
import { PaceGraph } from './PaceGraph';
import { MistakeDiffBoxes } from './MistakeDiffBoxes';
import { CoinDropLayer } from './CoinDropLayer';

interface ResultsScreenProps {
  passageTitle: string;
  stats: SpeedStats;
  keys: number;
  elapsed: number;
  coinDelta: number;
  coinReason: string;
  untimed: boolean;
  paceHistory: PacePoint[];
  progress: UserProgress;
  onBackWelcome: () => void;
  onOpenIceCream: () => void;
  onRetake: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  passageTitle,
  stats,
  keys,
  elapsed,
  coinDelta,
  coinReason,
  untimed,
  paceHistory,
  progress,
  onBackWelcome,
  onOpenIceCream,
  onRetake
}) => {
  const [coinTriggerKey, setCoinTriggerKey] = useState(0);

  useEffect(() => {
    if (coinDelta > 0) {
      setCoinTriggerKey((k) => k + 1);
    }
  }, [coinDelta]);

  return (
    <div className="mx-auto flex min-h-screen max-w-[1180px] flex-col px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="font-display text-[clamp(1.8rem,3.5vw,2.5rem)] font-bold text-[var(--text)]">
            JCA Typing Test Results
          </h1>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {untimed ? `${passageTitle} · No Timer (Practice Mode)` : `${passageTitle} · ${elapsed}s elapsed`}
          </p>
        </div>
        <button
          type="button"
          onClick={onBackWelcome}
          className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-alt)]"
        >
          ← Back to Welcome
        </button>
      </div>

      <div className="tabular my-5 grid grid-cols-2 gap-3.5 lg:grid-cols-6">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="text-xs text-[var(--muted)]">Net Speed</div>
          <div className="my-1 text-3xl font-bold text-[var(--primary)]">{untimed ? '—' : stats.net}</div>
          <div className="text-xs text-[var(--muted)]">WPM</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="text-xs text-[var(--muted)]">Gross Speed</div>
          <div className="my-1 text-3xl font-bold text-[var(--text)]">{untimed ? '—' : stats.gross}</div>
          <div className="text-xs text-[var(--muted)]">WPM</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="text-xs text-[var(--muted)]">Error Percentage</div>
          <div className="my-1 text-3xl font-bold text-[var(--text)]">{stats.errPct}%</div>
          <div className="text-xs text-[var(--muted)]">of typed words</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="text-xs text-[var(--muted)]">Full Mistake</div>
          <div className="my-1 text-3xl font-bold text-[var(--rose)]">{stats.full}</div>
          <div className="text-xs text-[var(--muted)]">1.0 pt each</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="text-xs text-[var(--muted)]">Half Mistake</div>
          <div className="my-1 text-3xl font-bold text-[var(--amber)]">{stats.half}</div>
          <div className="text-xs text-[var(--muted)]">0.5 pt each</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="text-xs text-[var(--muted)]">Keystrokes</div>
          <div className="my-1 text-3xl font-bold text-[var(--text)]">{keys}</div>
          <div className="text-xs text-[var(--muted)]">total pressed</div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-[1.8fr_1fr]">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="text-lg font-bold text-[var(--text)]">Pace Graph (WPM Over Time)</h2>
            <div className="flex gap-3.5 text-xs text-[var(--muted)]">
              <span>— Net WPM</span>
              <span>--- Gross WPM</span>
              <span className="text-[var(--emerald)]">--- {progress.targetWpm} WPM Target</span>
            </div>
          </div>
          <PaceGraph
            paceHistory={paceHistory}
            fallbackPoint={{ sec: Math.max(1, elapsed), net: stats.net, gross: stats.gross }}
            targetWpmLine={progress.targetWpm}
          />
        </section>

        <section className="relative flex flex-col justify-between gap-4 rounded-2xl border border-[var(--amber-border)] bg-[var(--amber-bg)] p-5 shadow-[var(--shadow)]">
          <CoinDropLayer
            triggerKey={coinTriggerKey}
            amount={coinDelta > 0 ? coinDelta : 0}
            soundEnabled={progress.soundEnabled}
            startY={-34}
            endY={165}
            centerPct={48}
            spreadPct={9}
          />
          <div className="tabular">
            <h2 className="text-lg font-bold text-[var(--text)]">Coin Jar Update (₹)</h2>
            <div
              className="mt-2 text-4xl font-bold"
              style={{
                color: coinDelta > 0 ? 'var(--emerald)' : coinDelta < 0 ? 'var(--rose)' : 'var(--muted)'
              }}
            >
              {coinDelta > 0
                ? `+₹${coinDelta.toFixed(2)}`
                : coinDelta < 0
                ? `−₹${Math.abs(coinDelta).toFixed(2)}`
                : '₹0.00'}
            </div>
            <div className="text-xs text-[var(--muted)]">
              {coinDelta > 0
                ? '₹ added to your savings jar'
                : coinDelta < 0
                ? '₹ deducted (below target WPM)'
                : coinReason}
            </div>
            <hr className="my-3.5 border-[var(--amber-border)]" />
            <div className="mb-1.5 flex justify-between text-sm">
              <span>Total Jar Balance</span>
              <strong>₹{progress.jarCoins.toFixed(2)}</strong>
            </div>
            <div className="mb-1.5 flex justify-between text-sm">
              <span>Target Level</span>
              <strong className="text-[var(--primary)]">{progress.targetWpm} WPM</strong>
            </div>
            <div className="mb-1.5 flex justify-between text-sm">
              <span>Soft Serve Price</span>
              <strong className="text-[var(--rose)]">₹{FIXED_PRICE.toFixed(2)}</strong>
            </div>
            <div className="text-xs text-[var(--muted)]">{coinReason}</div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onOpenIceCream}
              className="min-h-[44px] rounded-xl bg-[var(--rose)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--rose-hover)]"
            >
              Open Ice Cream Jar
            </button>
            <button
              type="button"
              onClick={onRetake}
              className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-alt)]"
            >
              Retake Test
            </button>
          </div>
        </section>
      </div>

      <MistakeDiffBoxes stats={stats} />
    </div>
  );
};
