import React, { useEffect, useRef, useState } from 'react';
import type { FontStyleId, PacePoint, Passage, UserProgress } from '../types';
import { computeSpeedsFromText, formatTime } from '../utils/typingEngine';
import { soundEngine } from '../utils/sound';
import { HighlightedPassage } from './HighlightedPassage';

interface PracticeScreenProps {
  origin: 'welcome' | 'icecream';
  progress: UserProgress;
  passage: Passage;
  fontStyle: FontStyleId;
  zoom: number;
  onBack: () => void;
  onOpenPassageModal: () => void;
  onPickRandomPassage: () => void;
  onOpenTimerModal: () => void;
  onChangeFontStyle: (font: FontStyleId) => void;
  onChangeZoom: (zoom: number) => void;
  onToggleSound: () => void;
  onToggleTheme: () => void;
  onSubmitTest: (payload: {
    typedText: string;
    elapsedSec: number;
    paceHistory: PacePoint[];
  }) => void;
}

const FONT_CLASS_MAP: Record<FontStyleId, string> = {
  times: 'font-times-typing',
  mono: 'font-mono-typing',
  classic: 'font-classic-typing',
  serif: 'font-serif-typing',
  sans: 'font-sans-typing'
};

const BLOCKED_KEYS = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'Home', 'End', 'PageUp', 'PageDown', 'Tab', 'Insert',
  'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'
]);

const BLOCKED_INPUT_TYPES = new Set([
  'insertFromPaste',
  'insertFromPasteAsQuotation',
  'insertFromDrop',
  'deleteByCut',
  'historyUndo',
  'historyRedo'
]);

export const PracticeScreen: React.FC<PracticeScreenProps> = ({
  origin,
  progress,
  passage,
  fontStyle,
  zoom,
  onBack,
  onOpenPassageModal,
  onPickRandomPassage,
  onOpenTimerModal,
  onChangeFontStyle,
  onChangeZoom,
  onToggleSound,
  onToggleTheme,
  onSubmitTest
}) => {
  const [typedText, setTypedText] = useState('');
  const [timeLeft, setTimeLeft] = useState(progress.durationSeconds);
  const [hasStarted, setHasStarted] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [blockedNotice, setBlockedNotice] = useState('');

  const paceHistoryRef = useRef<PacePoint[]>([]);
  const typedTextRef = useRef('');
  const timeLeftRef = useRef(progress.durationSeconds);
  const hasStartedRef = useRef(false);
  const isSubmittedRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const blockedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const untimed = progress.durationSeconds === 0;

  const resetPractice = () => {
    setTypedText('');
    typedTextRef.current = '';
    setTimeLeft(progress.durationSeconds);
    timeLeftRef.current = progress.durationSeconds;
    setHasStarted(false);
    hasStartedRef.current = false;
    setIsSubmitted(false);
    isSubmittedRef.current = false;
    paceHistoryRef.current = [];
    setBlockedNotice('');
    setTimeout(() => textareaRef.current?.focus(), 20);
  };

  useEffect(() => {
    resetPractice();
  }, [passage.title, passage.text, progress.durationSeconds]);

  useEffect(() => {
    if (!hasStarted || untimed || isSubmitted) return;

    const id = setInterval(() => {
      setTimeLeft((prev) => {
        const next = prev - 1;
        timeLeftRef.current = next;
        const elapsed = progress.durationSeconds - next;
        if (elapsed > 0 && (elapsed % 2 === 0 || next <= 0)) {
          const live = computeSpeedsFromText(passage.text, typedTextRef.current, elapsed);
          paceHistoryRef.current.push({ sec: elapsed, net: live.net, gross: live.gross });
        }
        if (next <= 0 && !isSubmittedRef.current) {
          isSubmittedRef.current = true;
          setIsSubmitted(true);
          onSubmitTest({
            typedText: typedTextRef.current,
            elapsedSec: progress.durationSeconds,
            paceHistory: [...paceHistoryRef.current]
          });
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [hasStarted, untimed, isSubmitted, progress.durationSeconds, passage.text, onSubmitTest]);

  const showBlocked = (reason: string) => {
    soundEngine.playBlocked(progress.soundEnabled);
    setBlockedNotice(`JCA Exam Lock: ${reason} is not allowed`);
    if (blockedTimerRef.current) clearTimeout(blockedTimerRef.current);
    blockedTimerRef.current = setTimeout(() => setBlockedNotice(''), 3000);
  };

  const handleTextChange = (nextVal: string) => {
    if (isSubmittedRef.current) return;
    if (!hasStartedRef.current && nextVal.length > 0) {
      hasStartedRef.current = true;
      setHasStarted(true);
    }
    if (nextVal.length !== typedTextRef.current.length) {
      soundEngine.playClick(progress.soundEnabled);
    }
    typedTextRef.current = nextVal;
    setTypedText(nextVal);
  };

  const handleManualSubmit = () => {
    if (isSubmittedRef.current) return;
    isSubmittedRef.current = true;
    setIsSubmitted(true);
    const elapsed = untimed
      ? 0
      : hasStartedRef.current
      ? Math.max(1, progress.durationSeconds - timeLeftRef.current)
      : 1;
    onSubmitTest({
      typedText: typedTextRef.current,
      elapsedSec: elapsed,
      paceHistory: [...paceHistoryRef.current]
    });
  };

  const keys = typedText.length;
  const elapsed = untimed ? 0 : Math.max(1, progress.durationSeconds - timeLeft);
  const live = !untimed && hasStarted ? computeSpeedsFromText(passage.text, typedText, elapsed) : { net: 0 };
  const urgent = !untimed && timeLeft <= 30 && timeLeft > 0;
  const wpmWarning =
    !untimed && hasStarted && timeLeft > 0 && elapsed >= 8 && live.net < progress.targetWpm;
  const notifyRed = Boolean(blockedNotice) || wpmWarning;
  const iceEnabled = progress.saveForIceCream !== false;
  const fontSizePx = Math.round((17 * zoom) / 100);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 md:sticky md:top-0 md:z-20">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2 xl:flex-nowrap">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-semibold hover:bg-[var(--surface-alt)]"
            >
              {origin === 'icecream' ? '← Ice Cream' : '← Welcome'}
            </button>
            <button
              type="button"
              onClick={onOpenPassageModal}
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-semibold hover:bg-[var(--surface-alt)]"
            >
              Passages (20)
            </button>
            <button
              type="button"
              onClick={onPickRandomPassage}
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)] px-2.5 py-1.5 text-[13px] font-semibold text-[var(--text)] hover:opacity-90"
            >
              🎲 Random Passage
            </button>
            <button
              type="button"
              onClick={onOpenTimerModal}
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-semibold hover:bg-[var(--surface-alt)]"
            >
              {untimed ? 'Timer (No Timer)' : `Edit Timer (${formatTime(progress.durationSeconds)})`}
            </button>

            <select
              aria-label="Set font style"
              value={fontStyle}
              onChange={(e) => onChangeFontStyle(e.target.value as FontStyleId)}
              className="min-h-[38px] cursor-pointer rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1.5 text-[13px] font-semibold text-[var(--text)]"
            >
              <option value="times">Times New Roman</option>
              <option value="mono">JetBrains Mono</option>
              <option value="classic">Courier Classic</option>
              <option value="serif">Editorial Serif</option>
              <option value="sans">Clean Sans</option>
            </select>

            <div className="inline-flex overflow-hidden rounded-xl border border-[var(--border-strong)]">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => onChangeZoom(Math.max(80, zoom - 10))}
                className="min-h-[38px] bg-[var(--surface)] px-2 text-sm font-semibold hover:bg-[var(--surface-alt)]"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => onChangeZoom(100)}
                className="tabular min-h-[38px] border-x border-[var(--border)] bg-[var(--surface)] px-2 text-[13px] font-semibold hover:bg-[var(--surface-alt)]"
              >
                {zoom}%
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => onChangeZoom(Math.min(160, zoom + 10))}
                className="min-h-[38px] bg-[var(--surface)] px-2 text-sm font-semibold hover:bg-[var(--surface-alt)]"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label="Toggle exam hall typing sound"
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-semibold hover:bg-[var(--surface-alt)]"
            >
              {progress.soundEnabled ? '🔊 Sound On' : '🔇 Sound Off'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle light or dark display"
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-semibold hover:bg-[var(--surface-alt)]"
            >
              {progress.isDark ? '☀ Light' : '🌙 Dark'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
                else document.exitFullscreen().catch(() => {});
              }}
              aria-label="Toggle fullscreen"
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-semibold hover:bg-[var(--surface-alt)]"
            >
              ⛶ Fullscreen
            </button>
            <div
              className={`tabular inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3 py-1.5 font-mono text-[15px] font-bold ${
                urgent
                  ? 'border-red-600 bg-red-600 text-white'
                  : 'border-[var(--border-strong)] bg-[var(--surface-alt)] text-[var(--text)]'
              }`}
            >
              <span>{untimed ? 'No Timer' : formatTime(timeLeft)}</span>
              {urgent ? <span className="font-sans text-[11px]">30S LEFT</span> : null}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-3.5 px-6 py-5">
        <div className="tabular flex flex-wrap items-center justify-between gap-2.5 text-[13px] text-[var(--muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <strong className="text-[var(--text)]">{passage.title}</strong>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span>
              <strong>{keys}</strong> {keys === 1 ? 'keystroke' : 'keystrokes'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong>{untimed ? 'Practice Mode' : `${live.net} WPM`}</strong> (Target: {progress.targetWpm})
            </span>
          </div>
          <span>
            {iceEnabled ? (
              <>
                Jar: <strong className="text-[var(--amber)]">₹{progress.jarCoins.toFixed(2)}</strong>
              </>
            ) : (
              'Ice Cream Saving: OFF'
            )}
          </span>
        </div>

        {wpmWarning ? (
          <div className="rounded-xl border border-amber-500/45 bg-amber-500/15 px-3.5 py-2.5 text-[13px] font-semibold text-[var(--text)]">
            ⚠ Speed notice: Current rate is {live.net} WPM (below {progress.targetWpm} WPM target level).
          </div>
        ) : null}

        {blockedNotice ? (
          <div className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-[13px] font-semibold text-slate-50">
            {blockedNotice}
          </div>
        ) : null}

        <HighlightedPassage
          passageText={passage.text}
          typedText={typedText}
          fontStyle={fontStyle}
          zoom={zoom}
          onBlockedAction={showBlocked}
        />

        <section
          className={`flex flex-1 flex-col rounded-2xl border p-5 shadow-[var(--shadow)] transition-colors ${
            notifyRed
              ? 'border-red-400 bg-red-50 ring-2 ring-red-500/20 dark:border-red-600/70 dark:bg-red-950/30'
              : 'border-[var(--border)] bg-[var(--surface)]'
          }`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5 text-xs font-semibold text-[var(--muted)]">
            <span>
              {untimed
                ? hasStarted
                  ? 'Your Typing Sheet (Untimed practice in progress)'
                  : 'Your Typing Sheet (No Timer — free practice typing mode)'
                : hasStarted
                ? 'Your Typing Sheet (Exam in progress)'
                : 'Your Typing Sheet (Start typing below to begin timer)'}
            </span>
            <span>JCA Lock: No Paste, Arrows, or Spellcheck</span>
          </div>

          <textarea
            ref={textareaRef}
            id="jca-typing-input"
            value={typedText}
            onChange={(e) => handleTextChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && !e.altKey) {
                e.preventDefault();
                showBlocked('Shortcut keys');
                return;
              }
              if (BLOCKED_KEYS.has(e.key)) {
                e.preventDefault();
                showBlocked(e.key);
              }
            }}
            onBeforeInput={(e) => {
              const nativeEvt = e.nativeEvent as InputEvent;
              if (nativeEvt.inputType && BLOCKED_INPUT_TYPES.has(nativeEvt.inputType)) {
                e.preventDefault();
                showBlocked('Editing/Pasting');
              }
            }}
            onPaste={(e) => { e.preventDefault(); showBlocked('paste'); }}
            onCopy={(e) => { e.preventDefault(); showBlocked('copy'); }}
            onCut={(e) => { e.preventDefault(); showBlocked('cut'); }}
            onDrop={(e) => { e.preventDefault(); showBlocked('drop'); }}
            onContextMenu={(e) => { e.preventDefault(); showBlocked('contextmenu'); }}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            placeholder="Begin typing the passage exactly as shown above. The timer starts on your first keystroke..."
            className={`min-h-[190px] w-full flex-1 resize-none border-none bg-transparent leading-[1.75] text-[var(--text)] outline-none ${FONT_CLASS_MAP[fontStyle]}`}
            style={{ fontSize: `${fontSizePx}px` }}
          />
        </section>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2.5 pt-1.5">
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={resetPractice}
              className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-alt)]"
            >
              ↺ Retake Test
            </button>
            <button
              type="button"
              onClick={onPickRandomPassage}
              className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-alt)]"
            >
              🎲 Next Random Passage
            </button>
          </div>
          <button
            type="button"
            onClick={handleManualSubmit}
            className="min-h-[44px] rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
          >
            Submit Test →
          </button>
        </div>
      </main>
    </div>
  );
};
