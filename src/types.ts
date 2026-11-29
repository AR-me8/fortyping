export type ScreenName =
  | 'welcome'
  | 'icecream'
  | 'practice'
  | 'results'
  | 'challenge'
  | 'challenge-results';

export type FontStyleId = 'times' | 'mono' | 'classic' | 'serif' | 'sans';

export interface Passage {
  id?: string;
  title: string;
  category?: string;
  text: string;
}

export interface PlacedBadge {
  id: string;
  type: 'crown' | 'icecream';
  xPct: number;
  yPct: number;
}

export interface ScoreRecord {
  passageTitle: string;
  netWpm: number;
  grossWpm: number;
  errorPct: number;
  coinsEarned: number;
  untimed: boolean;
  createdAtMs: number;
}

export interface UserProgress {
  jarCoins: number;
  servings: number;
  crowns: number;
  targetWpm: number;
  totalTests: number;
  bestNetWpm: number;
  lastCoinNote: string;
  saveForIceCream: boolean;
  isDark: boolean;
  soundEnabled: boolean;
  durationSeconds: number;
  placedBadges: PlacedBadge[];
  notifications: string[];
  scores: ScoreRecord[];
}

export interface AccountSummary {
  name: string;
  nameKey: string;
  bestNetWpm: number;
  crowns: number;
  servings: number;
  online?: boolean;
}

export interface AuthenticatedUser {
  name: string;
  nameKey: string;
  progress: UserProgress;
}

export interface PacePoint {
  sec: number;
  net: number;
  gross: number;
}

export interface MistakeToken {
  word: string;
  status: 'exact' | 'half' | 'full' | 'extra' | 'omitted' | 'untyped';
  penalty: number;
  reason?: string;
}

export interface MistakeAnalysis {
  full: number;
  half: number;
  spacingHalf: number;
  penaltyPoints: number;
  errPct: number;
  wordsCount: number;
  originalTokens: MistakeToken[];
  typedTokens: MistakeToken[];
}

export interface SpeedStats extends MistakeAnalysis {
  gross: number;
  net: number;
}

export interface LivePassageToken {
  word: string;
  status: 'done' | 'wrong' | 'active' | 'active-wrong' | 'untyped';
  matchedPrefixLen?: number;
  reason?: string;
}

export interface LiveHighlightResult {
  tokens: LivePassageToken[];
  activeIndex: number;
  completedCount: number;
  wrongCount: number;
}

export interface ChallengePlayerState {
  keys: number;
  words: number;
  netWpm: number;
  grossWpm: number;
  errPct: number;
  full: number;
  half: number;
  finished: boolean;
  typedText: string;
  elapsed: number;
  paceHistory: PacePoint[];
}

export interface ChallengeRoom {
  id: string;
  hostKey: string;
  hostName: string;
  guestKey: string;
  guestName: string;
  guestAccepted: boolean;
  passage: Passage;
  durationSeconds: number;
  status: 'lobby' | 'racing' | 'finished';
  startAtMs: number;
  players: Record<string, ChallengePlayerState>;
  winnerKey: string | null;
  crownAwarded: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}
