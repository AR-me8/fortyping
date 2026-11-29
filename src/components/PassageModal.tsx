import React, { useMemo, useState } from 'react';
import { PASSAGES, pickRandomPassage } from '../data/passages';
import type { Passage } from '../types';

interface PassageModalProps {
  isOpen: boolean;
  initialPassage: Passage;
  onClose: () => void;
  onSave: (passage: Passage) => void;
}

export const PassageModal: React.FC<PassageModalProps> = ({
  isOpen,
  initialPassage,
  onClose,
  onSave
}) => {
  const [title, setTitle] = useState(initialPassage.title);
  const [text, setText] = useState(initialPassage.text);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setTitle(initialPassage.title);
      setText(initialPassage.text);
      setFilter('');
      setError('');
    }
  }, [isOpen, initialPassage]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filteredPassages = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return PASSAGES;
    return PASSAGES.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        p.text.toLowerCase().includes(q)
    );
  }, [filter]);

  if (!isOpen) return null;

  const handlePickRandom = () => {
    const picked = pickRandomPassage(title);
    setTitle(picked.title);
    setText(picked.text);
    setError('');
  };

  const handleUsePassage = () => {
    const trimmed = text.trim();
    if (trimmed.length < 15) {
      setError('Passage must be at least 15 characters long.');
      return;
    }
    onSave({
      title: title.trim() || 'Custom Passage',
      text: trimmed
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="flex max-h-[90vh] w-full max-w-[740px] flex-col gap-3.5 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-[var(--text)]">Select from 20 Passages or Paste Custom Text</h3>
            <p className="text-xs text-[var(--muted)]">Pick any of the 20 curated passages, roll a random one, or paste your own.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close passage modal"
            className="min-h-[40px] rounded-xl border border-[var(--border-strong)] px-3 py-1.5 text-sm font-semibold hover:bg-[var(--surface-alt)]"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter 20 passages by title or topic..."
            className="min-w-[200px] flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          />
          <button
            type="button"
            onClick={handlePickRandom}
            className="min-h-[40px] whitespace-nowrap rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)] px-3.5 py-2 text-sm font-semibold text-[var(--text)] hover:opacity-90"
          >
            🎲 Random from 20
          </button>
        </div>

        <div className="grid max-h-[210px] grid-cols-1 gap-2 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5 sm:grid-cols-2">
          {filteredPassages.map((p) => {
            const selected = p.title === title;
            return (
              <button
                key={p.id || p.title}
                type="button"
                onClick={() => {
                  setTitle(p.title);
                  setText(p.text);
                  setError('');
                }}
                className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                  selected
                    ? 'border-[var(--primary)] bg-[var(--surface)] font-semibold shadow-sm'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-alt)]'
                }`}
              >
                <span className="font-semibold text-[var(--text)]">{p.title}</span>
                <span className="mt-0.5 text-[11px] text-[var(--muted)]">{p.category}</span>
              </button>
            );
          })}
          {filteredPassages.length === 0 ? (
            <div className="col-span-full py-4 text-center text-xs text-[var(--muted)]">
              No passages match &ldquo;{filter}&rdquo;.
            </div>
          ) : null}
        </div>

        <label className="text-xs font-semibold text-[var(--text)]">
          Passage Title
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          />
        </label>

        <label className="text-xs font-semibold text-[var(--text)]">
          Passage Content (or paste any passage)
          <textarea
            rows={5}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError('');
            }}
            className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
          />
        </label>

        {error ? (
          <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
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
            onClick={handleUsePassage}
            className="min-h-[40px] rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
          >
            Use This Passage
          </button>
        </div>
      </div>
    </div>
  );
};
