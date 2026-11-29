import type {
  LiveHighlightResult,
  LivePassageToken,
  MistakeAnalysis,
  MistakeToken,
  SpeedStats
} from '../types';

export const FIXED_PRICE = 10.0;
export const CROWN_SELL_COINS = 3.0;
export const FAIL_COIN_PENALTY = 0.5;

export function roundCoins(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

export function countWords(txt: string): number {
  const trimmed = txt.trim();
  return trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
}

export function classifyPair(refW: string, typW: string): 'exact' | 'half' | 'full' {
  if (refW === typW) return 'exact';
  if (refW.toLowerCase() === typW.toLowerCase()) return 'half';
  const strip = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
  const cr = strip(refW);
  const ct = strip(typW);
  return cr && cr === ct ? 'half' : 'full';
}

function alignWords(refWords: string[], typWords: string[]) {
  const maxRef = Math.min(refWords.length, typWords.length + Math.max(8, Math.ceil(typWords.length * 0.25)));
  const target = refWords.slice(0, maxRef);
  const m = typWords.length;
  const n = target.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  const op: string[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill('match'));

  for (let i = 1; i <= m; i++) {
    dp[i][0] = i * 1.001;
    op[i][0] = 'ins';
  }
  for (let j = 1; j <= n; j++) {
    dp[0][j] = j;
    op[0][j] = 'del';
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const k = classifyPair(target[j - 1], typWords[i - 1]);
      const cost = k === 'exact' ? 0 : k === 'half' ? 0.5 : 1;
      const d = dp[i - 1][j - 1] + cost;
      const u = dp[i - 1][j] + 1.001;
      const l = dp[i][j - 1] + 1;
      if (d <= u && d <= l) {
        dp[i][j] = d;
        op[i][j] = k === 'exact' ? 'match' : k;
      } else if (u <= l) {
        dp[i][j] = u;
        op[i][j] = 'ins';
      } else {
        dp[i][j] = l;
        op[i][j] = 'del';
      }
    }
  }

  let bestJ = 0;
  let bestS = Infinity;
  for (let j = 0; j <= n; j++) {
    if (dp[m][j] <= bestS + 1e-6) {
      bestS = dp[m][j];
      bestJ = j;
    }
  }

  return { target, op, m, bestJ };
}

export function analyzeMistakes(passage: string, typed: string): MistakeAnalysis {
  const refWords = passage.trim().split(/\s+/).filter(Boolean);
  const typWords = typed.trim().split(/\s+/).filter(Boolean);
  if (!typWords.length) {
    return {
      full: 0,
      half: 0,
      spacingHalf: 0,
      penaltyPoints: 0,
      errPct: 0,
      wordsCount: 0,
      originalTokens: refWords.map((w) => ({ word: w, status: 'untyped', penalty: 0 })),
      typedTokens: []
    };
  }

  const spacingHalf = (typed.match(/ {2,}/g) || []).length;
  const { target, op, m, bestJ } = alignWords(refWords, typWords);

  let full = 0;
  let half = spacingHalf;
  let i = m;
  let j = bestJ;
  const revOrig: MistakeToken[] = [];
  const revTyped: MistakeToken[] = [];

  while (i > 0 || j > 0) {
    const a = op[i][j];
    if (a === 'match') {
      revOrig.push({ word: target[j - 1], status: 'exact', penalty: 0 });
      revTyped.push({ word: typWords[i - 1], status: 'exact', penalty: 0 });
      i--;
      j--;
    } else if (a === 'half') {
      half++;
      const reason = `Expected "${target[j - 1]}" (−0.5 pt)`;
      revOrig.push({ word: target[j - 1], status: 'half', penalty: 0.5, reason });
      revTyped.push({ word: typWords[i - 1], status: 'half', penalty: 0.5, reason });
      i--;
      j--;
    } else if (a === 'full') {
      full++;
      revOrig.push({ word: target[j - 1], status: 'full', penalty: 1, reason: `Typed "${typWords[i - 1]}" instead (−1.0 pt)` });
      revTyped.push({ word: typWords[i - 1], status: 'full', penalty: 1, reason: `Expected "${target[j - 1]}" (−1.0 pt)` });
      i--;
      j--;
    } else if (a === 'ins') {
      full++;
      revTyped.push({ word: typWords[i - 1], status: 'extra', penalty: 1, reason: 'Extra word inserted (−1.0 pt)' });
      i--;
    } else {
      full++;
      revOrig.push({ word: target[j - 1], status: 'omitted', penalty: 1, reason: 'Word omitted (−1.0 pt)' });
      j--;
    }
  }

  const originalTokens = revOrig.reverse();
  for (let k = bestJ; k < refWords.length; k++) {
    originalTokens.push({ word: refWords[k], status: 'untyped', penalty: 0 });
  }
  const typedTokens = revTyped.reverse();
  const penaltyPoints = Number((full + half * 0.5).toFixed(1));
  const errPct = Math.min(100, Number(((penaltyPoints / m) * 100).toFixed(1)));
  return { full, half, spacingHalf, penaltyPoints, errPct, wordsCount: typWords.length, originalTokens, typedTokens };
}

export function computeSpeedsFromText(passageText: string, typedText: string, elapsedSec: number): SpeedStats {
  const keys = typedText.length;
  if (!keys || elapsedSec <= 0) {
    return {
      gross: 0,
      net: 0,
      full: 0,
      half: 0,
      spacingHalf: 0,
      penaltyPoints: 0,
      errPct: 0,
      wordsCount: 0,
      originalTokens: [],
      typedTokens: []
    };
  }
  const mins = Math.max(elapsedSec / 60, 1 / 60);
  const gross = keys / 5 / mins;
  const m = analyzeMistakes(passageText, typedText);
  const net = Math.max(0, gross - m.penaltyPoints / mins);
  return { gross: Math.round(gross), net: Math.round(net), ...m };
}

export function calculateCoinDelta(netWpm: number, keys: number, targetWpm: number): number {
  if (keys <= 0) return 0;
  if (netWpm >= targetWpm) {
    const vol = Math.min(2.0, Math.max(0.35, keys / 300));
    return roundCoins(Math.max(0.75, Math.min(6.0, netWpm * 0.06) * vol));
  }
  return -FAIL_COIN_PENALTY;
}

/**
 * Computes real-time per-word highlights for the reference passage while typing:
 * - 'done': completed words typed accurately (soft yellow highlight)
 * - 'wrong': completed words typed wrong or skipped (red highlight)
 * - 'active': word currently being typed and matching prefix so far (vivid yellow highlight)
 * - 'active-wrong': word currently being typed with a mismatch prefix (vivid red highlight)
 * - 'untyped': upcoming words
 */
export function computeLiveHighlights(passageText: string, typedText: string): LiveHighlightResult {
  const refWords = passageText.trim().split(/\s+/).filter(Boolean);
  if (refWords.length === 0) {
    return { tokens: [], activeIndex: 0, completedCount: 0, wrongCount: 0 };
  }

  const trimmed = typedText.trim();
  if (!trimmed) {
    return {
      tokens: refWords.map((word, idx) => ({
        word,
        status: idx === 0 ? 'active' : 'untyped',
        matchedPrefixLen: 0
      })),
      activeIndex: 0,
      completedCount: 0,
      wrongCount: 0
    };
  }

  const endsWithSpace = /\s$/.test(typedText);
  const rawTokens = trimmed.split(/\s+/).filter(Boolean);
  const completedWords = endsWithSpace ? rawTokens : rawTokens.slice(0, -1);
  const currentPartial = endsWithSpace ? '' : rawTokens[rawTokens.length - 1] || '';

  const tokens: LivePassageToken[] = [];
  let wrongCount = 0;
  let activeIndex = 0;

  if (completedWords.length > 0) {
    const { target, op, m, bestJ } = alignWords(refWords, completedWords);
    let i = m;
    let j = bestJ;
    const revCompleted: LivePassageToken[] = [];

    while (i > 0 || j > 0) {
      const a = op[i][j];
      if (a === 'match') {
        revCompleted.push({ word: target[j - 1], status: 'done' });
        i--;
        j--;
      } else if (a === 'half' || a === 'full') {
        wrongCount++;
        revCompleted.push({
          word: target[j - 1],
          status: 'wrong',
          reason: `Typed "${completedWords[i - 1]}" instead of "${target[j - 1]}"`
        });
        i--;
        j--;
      } else if (a === 'ins') {
        // Extra typed word doesn't consume a reference word
        i--;
      } else {
        wrongCount++;
        revCompleted.push({
          word: target[j - 1],
          status: 'wrong',
          reason: `Skipped "${target[j - 1]}"`
        });
        j--;
      }
    }

    const alignedPrefix = revCompleted.reverse();
    tokens.push(...alignedPrefix);
    activeIndex = bestJ;
  }

  if (activeIndex < refWords.length) {
    const targetWord = refWords[activeIndex];
    if (!currentPartial) {
      tokens.push({ word: targetWord, status: 'active', matchedPrefixLen: 0 });
    } else {
      const matchesPrefix = targetWord.startsWith(currentPartial);
      if (matchesPrefix) {
        tokens.push({
          word: targetWord,
          status: 'active',
          matchedPrefixLen: currentPartial.length
        });
      } else {
        wrongCount++;
        tokens.push({
          word: targetWord,
          status: 'active-wrong',
          reason: `Typing "${currentPartial}" does not match "${targetWord}"`
        });
      }
    }

    for (let k = activeIndex + 1; k < refWords.length; k++) {
      tokens.push({ word: refWords[k], status: 'untyped' });
    }
  } else {
    activeIndex = refWords.length - 1;
  }

  return {
    tokens,
    activeIndex,
    completedCount: completedWords.length,
    wrongCount
  };
}
