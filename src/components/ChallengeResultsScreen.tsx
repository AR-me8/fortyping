import React from 'react';
import type { ChallengeRoom } from '../types';
import { computeSpeedsFromText, formatTime } from '../utils/typingEngine';
import { PaceGraph } from './PaceGraph';
import { MistakeDiffBoxes } from './MistakeDiffBoxes';

interface ChallengeResultsScreenProps {
  room: ChallengeRoom;
  meKey: string;
  myName: string;
  onRematch: () => void;
  onBackHome: () => void;
}

export const ChallengeResultsScreen: React.FC<ChallengeResultsScreenProps> = ({
  room,
  meKey,
  myName,
  onRematch,
  onBackHome
}) => {
  const oppKey = room.hostKey === meKey ? room.guestKey : room.hostKey;
  const oppName = oppKey === room.hostKey ? room.hostName : room.guestName;

  const myData = room.players[meKey] || {
    keys: 0,
    words: 0,
    netWpm: 0,
    grossWpm: 0,
    errPct: 0,
    full: 0,
    half: 0,
    finished: false,
    typedText: '',
    elapsed: room.durationSeconds,
    paceHistory: []
  };

  const oppData = room.players[oppKey] || {
    keys: 0,
    words: 0,
    netWpm: 0,
    grossWpm: 0,
    errPct: 0,
    full: 0,
    half: 0,
    finished: false,
    typedText: '',
    elapsed: 0,
    paceHistory: []
  };

  const stats = computeSpeedsFromText(
    room.passage.text,
    myData.typedText || '',
    Math.max(1, myData.elapsed || room.durationSeconds)
  );

  let outcomeTitle = `Waiting for ${oppName} to finish...`;
  let outcomeDesc = 'Results and Crown reward will update automatically once your opponent finishes.';
  if (oppData.finished && myData.finished) {
    if (room.winnerKey === meKey) {
      outcomeTitle = '👑 You Won! (+1 Crown)';
      outcomeDesc = `You beat ${oppName} (${myData.netWpm} WPM vs ${oppData.netWpm} WPM). Keep your Crown badge on Home or sell it for ₹3.00!`;
    } else if (room.winnerKey === oppKey) {
      outcomeTitle = `👑 ${oppName} Won the Race`;
      outcomeDesc = `${oppName} scored ${oppData.netWpm} WPM vs your ${myData.netWpm} WPM. Invite them for a rematch!`;
    } else {
      outcomeTitle = '🤝 Tie Match!';
      outcomeDesc = `Both players tied at ${myData.netWpm} WPM with identical stats.`;
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-[1180px] flex-col px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="font-display text-[clamp(1.8rem,3.5vw,2.5rem)] font-bold text-[var(--text)]">
            Challenge Race Results
          </h1>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {room.passage.title} · {formatTime(room.durationSeconds)} race
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onRematch}
            className="min-h-[44px] rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
          >
            🔁 Invite to Race Again
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-alt)]"
          >
            ← Back to Home
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--amber-border)] bg-[var(--amber-bg)] p-5">
        <div className="max-w-xl">
          <div className="text-xs font-bold text-[var(--muted)]">Race Outcome</div>
          <h2 className="font-display mt-0.5 text-2xl font-bold text-[var(--text)]">{outcomeTitle}</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">{outcomeDesc}</p>
        </div>

        <div className="tabular flex flex-wrap gap-3.5">
          <div className="min-w-[155px] rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
            <div className="text-xs text-[var(--muted)]">You ({myName})</div>
            <div className="text-2xl font-bold text-[var(--primary)]">{myData.netWpm} WPM</div>
            <div className="text-xs text-[var(--muted)]">
              {myData.errPct}% err · {myData.keys} keystrokes
            </div>
          </div>
          <div className="min-w-[155px] rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
            <div className="text-xs text-[var(--muted)]">Opponent ({oppName})</div>
            <div className="text-2xl font-bold text-[var(--rose)]">{oppData.netWpm} WPM</div>
            <div className="text-xs text-[var(--muted)]">
              {oppData.finished
                ? `${oppData.errPct}% err · ${oppData.keys} keystrokes`
                : `Still typing (${oppData.keys} keystrokes)...`}
            </div>
          </div>
        </div>
      </div>

      <div className="tabular my-5 grid grid-cols-2 gap-3.5 lg:grid-cols-6">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="text-xs text-[var(--muted)]">Your Net Speed</div>
          <div className="my-1 text-3xl font-bold text-[var(--primary)]">{myData.netWpm}</div>
          <div className="text-xs text-[var(--muted)]">WPM</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="text-xs text-[var(--muted)]">Your Gross Speed</div>
          <div className="my-1 text-3xl font-bold text-[var(--text)]">{myData.grossWpm}</div>
          <div className="text-xs text-[var(--muted)]">WPM</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <div className="text-xs text-[var(--muted)]">Error Percentage</div>
          <div className="my-1 text-3xl font-bold text-[var(--text)]">{myData.errPct}%</div>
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
          <div className="my-1 text-3xl font-bold text-[var(--text)]">{myData.keys}</div>
          <div className="text-xs text-[var(--muted)]">total pressed</div>
        </div>
      </div>

      <section className="mb-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="text-lg font-bold text-[var(--text)]">Your Pace Graph (WPM Over Time)</h2>
          <div className="flex gap-3.5 text-xs text-[var(--muted)]">
            <span>— Net WPM</span>
            <span>--- Gross WPM</span>
          </div>
        </div>
        <PaceGraph
          paceHistory={myData.paceHistory || []}
          fallbackPoint={{
            sec: Math.max(1, myData.elapsed || 1),
            net: myData.netWpm,
            gross: myData.grossWpm
          }}
        />
      </section>

      <MistakeDiffBoxes stats={stats} />
    </div>
  );
};
