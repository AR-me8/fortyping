import React, { useEffect, useMemo, useRef } from 'react';
import type { FontStyleId } from '../types';
import { computeLiveHighlights } from '../utils/typingEngine';

interface HighlightedPassageProps {
  passageText: string;
  typedText: string;
  fontStyle: FontStyleId;
  zoom: number;
  boxId?: string;
  headerTitle?: string;
  onBlockedAction: (reason: string) => void;
}

const FONT_CLASS_MAP: Record<FontStyleId, string> = {
  times: 'font-times-typing',
  mono: 'font-mono-typing',
  classic: 'font-classic-typing',
  serif: 'font-serif-typing',
  sans: 'font-sans-typing'
};

export const HighlightedPassage: React.FC<HighlightedPassageProps> = ({
  passageText,
  typedText,
  fontStyle,
  zoom,
  boxId = 'passage-box',
  headerTitle = 'Reference Passage (Read & Transcribe)',
  onBlockedAction
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeWordRef = useRef<HTMLSpanElement | null>(null);

  const highlight = useMemo(
    () => computeLiveHighlights(passageText, typedText),
    [passageText, typedText]
  );

  // Smooth auto-scroll inside the passage box only (never scrolls outer window)
  useEffect(() => {
    const container = scrollContainerRef.current;
    const activeEl = activeWordRef.current;
    if (!container || !activeEl) return;

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    const relativeTop = activeRect.top - containerRect.top + container.scrollTop;
    const lineStep = Math.max(28, Math.round(activeRect.height * 1.15));
    const targetTop = Math.max(0, relativeTop - lineStep);

    if (Math.abs(container.scrollTop - targetTop) > 8) {
      container.scrollTo({
        top: targetTop,
        behavior: 'smooth'
      });
    }
  }, [highlight.activeIndex, passageText, zoom, fontStyle]);

  const fontSizePx = Math.round((17 * zoom) / 100);

  return (
    <section
      id={boxId}
      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]"
      onCopy={(e) => {
        e.preventDefault();
        onBlockedAction('Copying passage');
      }}
      onCut={(e) => {
        e.preventDefault();
        onBlockedAction('Copying passage');
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onBlockedAction('Copying passage');
      }}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5 text-xs font-semibold text-[var(--muted)]">
        <span>{headerTitle}</span>
        <div className="tabular flex flex-wrap items-center gap-3">
          <span>
            Word {Math.min(highlight.activeIndex + 1, highlight.tokens.length)} / {highlight.tokens.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#fef08a] border border-[#ca8a04]" />
            Current / Typed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#fecaca] border border-[#dc2626]" />
            Wrong ({highlight.wrongCount})
          </span>
          <span aria-hidden="true">·</span>
          <span>Auto-scroll ON</span>
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        data-testid="passage-scroll-container"
        className={`max-h-[168px] overflow-y-auto select-none leading-[1.85] ${FONT_CLASS_MAP[fontStyle]}`}
        style={{ fontSize: `${fontSizePx}px` }}
      >
        <div className="flex flex-wrap gap-x-1.5 gap-y-1">
          {highlight.tokens.map((tok, idx) => {
            const isActive = tok.status === 'active' || tok.status === 'active-wrong';
            let cls = 'px-0.5 text-[var(--text)]';
            if (tok.status === 'done') cls = 'live-tok-done';
            else if (tok.status === 'wrong') cls = 'live-tok-wrong';
            else if (tok.status === 'active') cls = 'live-tok-active';
            else if (tok.status === 'active-wrong') cls = 'live-tok-active-wrong';

            return (
              <span
                key={`${idx}-${tok.word}`}
                ref={isActive ? activeWordRef : undefined}
                data-token-status={tok.status}
                data-token-index={idx}
                title={tok.reason}
                className={cls}
              >
                {tok.word}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
};
