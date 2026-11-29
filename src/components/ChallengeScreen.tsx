import React, { useEffect, useRef, useState } from 'react';
import type { ChallengeRoom, FontStyleId, PacePoint, UserProgress } from '../types';
import { computeSpeedsFromText, formatTime } from '../utils/typingEngine';
import { soundEngine } from '../utils/sound';
import { HighlightedPassage } from './HighlightedPassage';

interface ChallengeScreenProps {
  room: ChallengeRoom;
  meKey: string;
  progress: UserProgress;
  serverClockOffsetMs: number;
  fontStyle: FontStyleId;
  zoom: number;
  onLeave: () => void;
  onOpenPassageModal: () => void;
  onPickRandomLobbyPassage: () => void;
  onOpenTimerModal: () => void;
  onChangeFontStyle: (font: FontStyleId) => void;
  onChangeZoom: (zoom: number) => void;
  onToggleSound: () => void;
  onToggleTheme: () => void;
  onStartRace: () => void;
  onSendProgress: (typedText: string) => void;
  onSubmitRace: (typedText: string, paceHistory: PacePoint[]) => void;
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

export const ChallengeScreen: React.FC<ChallengeScreenProps> = ({
  room,
  meKey,
  progress,
  serverClockOffsetMs,
  fontStyle,
  zoom,
  onLeave,
  onOpenPassageModal,
  onPickRandomLobbyPassage,
  onOpenTimerModal,
  onChangeFontStyle,
  onChangeZoom,
  onToggleSound,
  onToggleTheme,
  onStartRace,
  onSendProgress,
  onSubmitRace
}) => {
  const [typedText, setTypedText] = useState('');
  const [countdownLeft, setCountdownLeft] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState(room.durationSeconds);
  const [submitted, setSubmitted] = useState(false);
  const [blockedNotice, setBlockedNotice] = useState('');

  const typedTextRef = useRef('');
  const paceHistoryRef = useRef<PacePoint[]>([]);
  const submittedRef = useRef(false);
  const lastProgressSentRef = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const blockedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const oppKey = room.hostKey === meKey ? room.guestKey : room.hostKey;
  const oppName = oppKey === room.hostKey ? room.hostName : room.guestName;
  const myData = room.players[meKey] || { keys: 0, netWpm: 0, finished: false };
  const oppData = room.players[oppKey] || { keys: 0, netWpm: 0, finished: false };

  // Reset local typing state when entering a new room
  useEffect(() => {
    setTypedText('');
    typedTextRef.current = '';
    paceHistoryRef.current = [];
    setTimeLeft(room.durationSeconds);
    setSubmitted(false);
    submittedRef.current = false;
    setBlockedNotice('');
  }, [room.id]);

  // Synchronized countdown + live clock when racing
  useEffect(() => {
    if (room.status === 'lobby') {
      setTimeLeft(room.durationSeconds);
      setCountdownLeft(0);
      return;
    }

    if (room.status === 'finished') {
      if (!submittedRef.current) {
        submittedRef.current = true;
        setSubmitted(true);
        onSubmitRace(typedTextRef.current, [...paceHistoryRef.current]);
      }
      return;
    }

    const tick = () => {
      const serverNow = Date.now() + serverClockOffsetMs;
      const untilStart = room.startAtMs - serverNow;
      if (untilStart > 0) {
        setCountdownLeft(Math.ceil(untilStart / 1000));
        setTimeLeft(room.durationSeconds);
        return;
      }

      setCountdownLeft(0);
      if (textareaRef.current && textareaRef.current.disabled && !submittedRef.current) {
        setTimeout(() => textareaRef.current?.focus(), 20);
      }

      const elapsed = Math.floor((serverNow - room.startAtMs) / 1000);
      const rem = Math.max(0, room.durationSeconds - elapsed);
      setTimeLeft(rem);

      if (elapsed > 0 && elapsed % 2 === 0 && !submittedRef.current) {
        const live = computeSpeedsFromText(room.passage.text, typedTextRef.current, Math.max(1, elapsed));
        const prevLast = paceHistoryRef.current[paceHistoryRef.current.length - 1];
        if (!prevLast || prevLast.sec !== elapsed) {
          paceHistoryRef.current.push({ sec: elapsed, net: live.net, gross: live.gross });
        }
        onSendProgress(typedTextRef.current);
      }

      if (rem <= 0 && !submittedRef.current) {
        submittedRef.current = true;
        setSubmitted(true);
        onSubmitRace(typedTextRef.current, [...paceHistoryRef.current]);
      }
    };

    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [room.status, room.startAtMs, room.durationSeconds, room.passage.text, serverClockOffsetMs, onSendProgress, onSubmitRace]);

  const showBlocked = (reason: string) => {
    soundEngine.playBlocked(progress.soundEnabled);
    setBlockedNotice(`JCA Exam Lock: ${reason} is not allowed`);
    if (blockedTimerRef.current) clearTimeout(blockedTimerRef.current);
    blockedTimerRef.current = setTimeout(() => setBlockedNotice(''), 3000);
  };

  const handleTextChange = (nextVal: string) => {
    if (room.status !== 'racing' || countdownLeft > 0 || submittedRef.current) return;
    if (nextVal.length !== typedTextRef.current.length) {
      soundEngine.playClick(progress.soundEnabled);
    }
    typedTextRef.current = nextVal;
    setTypedText(nextVal);

    const now = Date.now();
    if (now - lastProgressSentRef.current >= 220) {
      lastProgressSentRef.current = now;
      onSendProgress(nextVal);
    }
  };

  const handleManualSubmit = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitted(true);
    onSubmitRace(typedTextRef.current, [...paceHistoryRef.current]);
  };

  const isLobby = room.status === 'lobby';
  const isCountingDown = room.status === 'racing' && countdownLeft > 0;
  const isLive = room.status === 'racing' && countdownLeft <= 0 && !submitted;
  const urgent = room.status === 'racing' && countdownLeft <= 0 && timeLeft <= 15 && timeLeft > 0;

  const elapsedNow = room.startAtMs
    ? Math.max(1, Math.round((Date.now() + serverClockOffsetMs - room.startAtMs) / 1000))
    : 1;
  const liveMyStats = isLive
    ? computeSpeedsFromText(room.passage.text, typedText, elapsedNow)
    : { net: myData.netWpm || 0 };

  const fontSizePx = Math.round((17 * zoom) / 100);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 md:sticky md:top-0 md:z-20">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2 xl:flex-nowrap">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onLeave}
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-semibold hover:bg-[var(--surface-alt)]"
            >
              ← Leave Race
            </button>
            <button
              type="button"
              disabled={!isLobby}
              onClick={onOpenPassageModal}
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-semibold hover:bg-[var(--surface-alt)] disabled:opacity-50"
            >
              Passages (20)
            </button>
            <button
              type="button"
              disabled={!isLobby}
              onClick={onPickRandomLobbyPassage}
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--amber-border)] bg-[var(--amber-bg)] px-2.5 py-1.5 text-[13px] font-semibold text-[var(--text)] hover:opacity-90 disabled:opacity-50"
            >
              🎲 Random Passage
            </button>
            <button
              type="button"
              disabled={!isLobby}
              onClick={onOpenTimerModal}
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-semibold hover:bg-[var(--surface-alt)] disabled:opacity-50"
            >
              Edit Timer ({formatTime(room.durationSeconds)})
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
              <span>{formatTime(timeLeft)}</span>
              {urgent ? <span className="font-sans text-[11px]">15S LEFT</span> : null}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-3.5 px-6 py-5">
        <div className="tabular flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[13px]">
          <div className="flex flex-wrap items-center gap-2">
            <strong>Challenge Race</strong> vs <strong className="text-[var(--primary)]">{oppName}</strong>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[var(--amber)]">
              {isLobby
                ? room.guestAccepted
                  ? 'Both Ready · Press Start Race'
                  : 'Lobby (Invite sent — friend can accept anytime)'
                : isCountingDown
                ? 'Starting...'
                : room.status === 'racing'
                ? 'Race Live!'
                : 'Finished'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span>
              You: <strong>{typedText.length}</strong> keystrokes · <strong>{liveMyStats.net} WPM</strong>
            </span>
            <span aria-hidden="true">|</span>
            <span>
              {oppName}: <strong>{oppData.keys || 0}</strong> keystrokes · <strong>{oppData.netWpm || 0} WPM</strong> (
              {oppData.finished ? 'Finished' : room.status === 'racing' ? 'Racing' : room.guestAccepted ? 'Ready' : 'Invited'})
            </span>
            {isLobby ? (
              <button
                type="button"
                onClick={onStartRace}
                className="min-h-[36px] rounded-xl bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)]"
              >
                Start Race
              </button>
            ) : null}
          </div>
        </div>

        {isCountingDown ? (
          <div className="rounded-xl border border-blue-500/35 bg-blue-600/10 px-4 py-2.5 text-sm font-semibold text-[var(--text)]">
            Race begins in {countdownLeft}... Hands ready!
          </div>
        ) : null}

        {blockedNotice ? (
          <div className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-[13px] font-semibold text-slate-50">
            {blockedNotice}
          </div>
        ) : null}

        <HighlightedPassage
          boxId="ch-passage-box"
          headerTitle={`Shared Race Passage: ${room.passage.title}`}
          passageText={room.passage.text}
          typedText={typedText}
          fontStyle={fontStyle}
          zoom={zoom}
          onBlockedAction={showBlocked}
        />

        <section
          className={`flex flex-1 flex-col rounded-2xl border p-5 shadow-[var(--shadow)] transition-colors ${
            blockedNotice
              ? 'border-red-400 bg-red-50 ring-2 ring-red-500/20 dark:border-red-600/70 dark:bg-red-950/30'
              : 'border-[var(--border)] bg-[var(--surface)]'
          }`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5 text-xs font-semibold text-[var(--muted)]">
            <span>
              {isLobby
                ? 'Shared Lobby — customize passage or timer together, then click Start Race'
                : isCountingDown
                ? 'Countdown in progress...'
                : 'Race in progress — type the passage as fast & accurately as you can!'}
            </span>
            <span>JCA Lock: No Paste, Arrows, or Spellcheck</span>
          </div>

          <textarea
            ref={textareaRef}
            id="ch-typing-input"
            value={typedText}
            disabled={!isLive}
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
            placeholder="Typing unlocks automatically when the race begins..."
            className={`min-h-[190px] w-full flex-1 resize-none border-none bg-transparent leading-[1.75] text-[var(--text)] outline-none disabled:opacity-60 ${FONT_CLASS_MAP[fontStyle]}`}
            style={{ fontSize: `${fontSizePx}px` }}
          />
        </section>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2.5 pt-1.5">
          <span className="tabular text-xs text-[var(--muted)]">
            Passage can be changed together before starting. Winner earns +1 Crown.
          </span>
          <button
            type="button"
            disabled={!isLive}
            onClick={handleManualSubmit}
            className="min-h-[44px] rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50"
          >
            Finish &amp; Submit →
          </button>
        </div>
      </main>
    </div>
  );
};
