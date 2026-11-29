import React from 'react';
import type { MistakeAnalysis } from '../types';

interface MistakeDiffBoxesProps {
  stats: MistakeAnalysis;
}

export const MistakeDiffBoxes: React.FC<MistakeDiffBoxesProps> = ({ stats }) => {
  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3.5">
        <div>
          <h2 className="text-lg font-bold text-[var(--text)]">Mistake Comparison &amp; Point Deductions</h2>
          <p className="tabular mt-0.5 text-[13px] text-[var(--muted)]">
            Total Penalty Points:{' '}
            <strong className="text-[var(--rose)]">{stats.penaltyPoints.toFixed(1)} pts</strong> ({stats.full} Full × 1.0 pt +{' '}
            {stats.half} Half × 0.5 pt)
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm border border-[#10b981] bg-[#a7f3d0]" />
            Correct (0 pt)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm border border-[#d97706] bg-[#fde68a]" />
            Half Mistake (−0.5 pt)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm border border-[#e11d48] bg-[#fecdd3]" />
            Full Mistake (−1.0 pt)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm border border-[#9333ea] bg-[#e9d5ff]" />
            Extra Word (−1.0 pt)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm border border-[#0284c7] bg-[#bae6fd]" />
            Omitted Word (−1.0 pt)
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--border)] pb-2 text-xs font-semibold text-[var(--muted)]">
            <span>Original Passage</span>
            <span>Shows skipped &amp; mismatched words</span>
          </div>
          <div className="font-times-typing flex max-h-[260px] flex-wrap content-start gap-x-1.5 gap-y-1 overflow-y-auto text-[17px] leading-[1.85]">
            {stats.originalTokens.map((tok, i) => (
              <span
                key={`${i}-${tok.word}`}
                className={tok.status === 'exact' ? 'tok-orig-exact' : `tok-${tok.status}`}
                title={tok.reason}
              >
                {tok.word}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--border)] pb-2 text-xs font-semibold text-[var(--muted)]">
            <span>Your Typed Box</span>
            <span>Hover words for mistake details</span>
          </div>
          <div className="font-times-typing flex max-h-[260px] flex-wrap content-start gap-x-1.5 gap-y-1 overflow-y-auto text-[17px] leading-[1.85]">
            {stats.typedTokens.length === 0 ? (
              <span className="text-sm italic text-[var(--muted)]">No text was typed in this session.</span>
            ) : (
              stats.typedTokens.map((tok, i) => (
                <span
                  key={`${i}-${tok.word}`}
                  className={`tok-${tok.status}`}
                  title={tok.reason || 'Matched accurately (0 pt)'}
                >
                  {tok.word}
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
