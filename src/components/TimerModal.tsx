import React, { useEffect, useState } from 'react';

interface TimerModalProps {
  isOpen: boolean;
  initialSeconds: number;
  allowNoTimer: boolean;
  onClose: () => void;
  onApply: (seconds: number) => void;
}

const PRESETS = [
  { sec: 0, label: 'No Timer (Practice)' },
  { sec: 30, label: '30 sec' },
  { sec: 60, label: '1 min' },
  { sec: 180, label: '3 min' },
  { sec: 300, label: '5 min' },
  { sec: 600, label: '10 min (JCA)' }
];

export const TimerModal: React.FC<TimerModalProps> = ({
  isOpen,
  initialSeconds,
  allowNoTimer,
  onClose,
  onApply
}) => {
  const [minutes, setMinutes] = useState(Math.floor(initialSeconds / 60));
  const [seconds, setSeconds] = useState(initialSeconds % 60);

  useEffect(() => {
    if (isOpen) {
      setMinutes(Math.floor(initialSeconds / 60));
      setSeconds(initialSeconds % 60);
    }
  }, [isOpen, initialSeconds]);

  if (!isOpen) return null;

  const handleApply = () => {
    const total = Math.max(0, Math.min(3600, (Number(minutes) || 0) * 60 + (Number(seconds) || 0)));
    if (!allowNoTimer) {
      onApply(Math.max(15, total));
    } else {
      onApply(total === 0 ? 0 : Math.max(10, total));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="flex w-full max-w-[460px] flex-col gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-[var(--text)]">Set Exam Timer</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close timer modal"
            className="min-h-[40px] rounded-xl border border-[var(--border-strong)] px-3 py-1.5 text-sm font-semibold hover:bg-[var(--surface-alt)]"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESETS.filter((p) => allowNoTimer || p.sec > 0).map((p) => (
            <button
              key={p.sec}
              type="button"
              onClick={() => {
                setMinutes(Math.floor(p.sec / 60));
                setSeconds(p.sec % 60);
              }}
              className="min-h-[38px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--surface-alt)]"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-semibold text-[var(--text)]">
            Minutes
            <input
              type="number"
              min={0}
              max={60}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
              className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
          <label className="text-xs font-semibold text-[var(--text)]">
            Seconds
            <input
              type="number"
              min={0}
              max={59}
              value={seconds}
              onChange={(e) => setSeconds(Number(e.target.value))}
              className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </label>
        </div>

        {allowNoTimer ? (
          <p className="text-xs text-[var(--muted)]">
            Set 0m 0s (or click No Timer) for untimed practice typing.
          </p>
        ) : null}

        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-alt)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="min-h-[40px] rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
          >
            Apply Timer
          </button>
        </div>
      </div>
    </div>
  );
};
