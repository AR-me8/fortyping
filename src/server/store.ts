import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AccountSummary,
  ChallengePlayerState,
  ChallengeRoom,
  PacePoint,
  Passage,
  UserProgress
} from '../src/types.ts';
import { PASSAGES } from '../src/data/passages.ts';
import { computeSpeedsFromText, roundCoins } from '../src/utils/typingEngine.ts';

export interface StoredAccount {
  name: string;
  nameKey: string;
  salt: string;
  passwordHash: string;
  createdAtMs: number;
  progress: UserProgress;
}

export interface AppStoreData {
  accounts: Record<string, StoredAccount>;
  rooms: Record<string, ChallengeRoom>;
}

export function createDefaultProgress(): UserProgress {
  return {
    jarCoins: 0,
    servings: 0,
    crowns: 0,
    targetWpm: 35,
    totalTests: 0,
    bestNetWpm: 0,
    lastCoinNote: '',
    saveForIceCream: true,
    isDark: false,
    soundEnabled: true,
    durationSeconds: 600,
    placedBadges: [],
    notifications: [],
    scores: []
  };
}

export function normalizeProgress(raw: Partial<UserProgress> | undefined): UserProgress {
  const p: UserProgress = { ...createDefaultProgress(), ...(raw || {}) };
  if (!Array.isArray(p.placedBadges)) p.placedBadges = [];
  if (!Array.isArray(p.notifications)) p.notifications = [];
  if (!Array.isArray(p.scores)) p.scores = [];
  p.targetWpm = Math.max(10, Math.min(150, Math.round(Number(p.targetWpm) || 35)));
  p.crowns = Math.max(0, Math.floor(Number(p.crowns) || 0));
  p.servings = Math.max(0, Math.floor(Number(p.servings) || 0));
  p.jarCoins = Math.max(0, roundCoins(Number(p.jarCoins) || 0));
  p.totalTests = Math.max(0, Math.floor(Number(p.totalTests) || 0));
  p.bestNetWpm = Math.max(0, Math.round(Number(p.bestNetWpm) || 0));
  p.durationSeconds = p.durationSeconds === 0
    ? 0
    : Math.max(10, Math.min(3600, Math.round(Number(p.durationSeconds) || 600)));
  return p;
}

export function hashPasswordWithSalt(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

export function verifyPasswordWithSalt(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPasswordWithSalt(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export class AppStore {
  private data: AppStoreData;
  private filePath: string | null;
  private sessionSecret: string;

  constructor(options?: { filePath?: string | null; sessionSecret?: string }) {
    this.filePath = options?.filePath === undefined
      ? path.resolve(process.cwd(), 'data', 'app-store.json')
      : options.filePath;
    this.sessionSecret = options?.sessionSecret || process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
    this.data = this.loadFromDisk();
  }

  private loadFromDisk(): AppStoreData {
    if (!this.filePath) {
      return { accounts: {}, rooms: {} };
    }
    try {
      if (!fs.existsSync(this.filePath)) {
        return { accounts: {}, rooms: {} };
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AppStoreData>;
      const accounts: Record<string, StoredAccount> = {};
      if (parsed.accounts && typeof parsed.accounts === 'object') {
        for (const [k, acc] of Object.entries(parsed.accounts)) {
          if (acc && typeof acc === 'object' && acc.name && acc.salt && acc.passwordHash) {
            accounts[k] = {
              ...acc,
              progress: normalizeProgress(acc.progress)
            };
          }
        }
      }
      const rooms: Record<string, ChallengeRoom> =
        parsed.rooms && typeof parsed.rooms === 'object' ? parsed.rooms : {};
      return { accounts, rooms };
    } catch {
      return { accounts: {}, rooms: {} };
    }
  }

  private persist(): void {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  createToken(nameKey: string): string {
    const exp = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const payload = Buffer.from(JSON.stringify({ nameKey, exp }), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', this.sessionSecret).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  verifyToken(token: string | undefined | null): string | null {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', this.sessionSecret).update(payload).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { nameKey?: string; exp?: number };
      if (!parsed.nameKey || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
      if (!this.data.accounts[parsed.nameKey]) return null;
      return parsed.nameKey;
    } catch {
      return null;
    }
  }

  registerAccount(rawName: string, password: string): { ok: true; user: { name: string; nameKey: string; progress: UserProgress }; token: string } | { ok: false; error: string; status: number } {
    const name = rawName.trim();
    const key = name.toLowerCase();
    if (name.length < 2 || name.length > 36) {
      return { ok: false, error: 'Name must be between 2 and 36 characters.', status: 400 };
    }
    if (password.length < 4 || password.length > 128) {
      return { ok: false, error: 'Password must be between 4 and 128 characters.', status: 400 };
    }
    if (this.data.accounts[key]) {
      return { ok: false, error: 'An account with that name already exists. Sign in instead.', status: 409 };
    }
    const { salt, hash } = hashPasswordWithSalt(password);
    const progress = createDefaultProgress();
    this.data.accounts[key] = {
      name,
      nameKey: key,
      salt,
      passwordHash: hash,
      createdAtMs: Date.now(),
      progress
    };
    this.persist();
    return {
      ok: true,
      user: { name, nameKey: key, progress },
      token: this.createToken(key)
    };
  }

  loginAccount(rawName: string, password: string): { ok: true; user: { name: string; nameKey: string; progress: UserProgress }; token: string } | { ok: false; error: string; status: number } {
    const name = rawName.trim();
    const key = name.toLowerCase();
    if (name.length < 2) {
      return { ok: false, error: 'Please enter a valid name.', status: 400 };
    }
    const acc = this.data.accounts[key];
    if (!acc) {
      return { ok: false, error: 'No account found with that name. Create one first.', status: 404 };
    }
    if (!verifyPasswordWithSalt(password, acc.salt, acc.passwordHash)) {
      return { ok: false, error: 'Incorrect password.', status: 401 };
    }
    return {
      ok: true,
      user: { name: acc.name, nameKey: acc.nameKey, progress: acc.progress },
      token: this.createToken(key)
    };
  }

  getAccount(nameKey: string): StoredAccount | null {
    return this.data.accounts[nameKey] || null;
  }

  updateProgress(nameKey: string, nextProgress: Partial<UserProgress>): UserProgress | null {
    const acc = this.data.accounts[nameKey];
    if (!acc) return null;
    acc.progress = normalizeProgress({ ...acc.progress, ...nextProgress });
    this.persist();
    return acc.progress;
  }

  searchAccounts(excludeKey: string, query: string, onlineKeys: Set<string>): AccountSummary[] {
    const q = query.trim().toLowerCase();
    return Object.values(this.data.accounts)
      .filter((acc) => acc.nameKey !== excludeKey && (!q || acc.name.toLowerCase().includes(q)))
      .sort((a, b) => {
        const aOnline = onlineKeys.has(a.nameKey) ? 1 : 0;
        const bOnline = onlineKeys.has(b.nameKey) ? 1 : 0;
        if (aOnline !== bOnline) return bOnline - aOnline;
        return b.progress.bestNetWpm - a.progress.bestNetWpm || a.name.localeCompare(b.name);
      })
      .map((acc) => ({
        name: acc.name,
        nameKey: acc.nameKey,
        bestNetWpm: acc.progress.bestNetWpm,
        crowns: acc.progress.crowns,
        servings: acc.progress.servings,
        online: onlineKeys.has(acc.nameKey)
      }));
  }

  createChallengeRoom(
    hostKey: string,
    guestKey: string,
    passage?: Passage,
    durationSeconds = 60
  ): { ok: true; room: ChallengeRoom } | { ok: false; error: string; status: number } {
    const host = this.data.accounts[hostKey];
    const guest = this.data.accounts[guestKey];
    if (!host) return { ok: false, error: 'Host account not found.', status: 404 };
    if (!guest) return { ok: false, error: 'Friend account not found.', status: 404 };
    if (hostKey === guestKey) return { ok: false, error: 'You cannot challenge yourself.', status: 400 };

    const safePassage: Passage = passage && passage.text && passage.text.trim().length >= 15
      ? { title: passage.title.trim() || 'Challenge Passage', text: passage.text.trim() }
      : { title: PASSAGES[0].title, text: PASSAGES[0].text };

    const safeDuration = Math.max(15, Math.min(3600, Math.round(Number(durationSeconds) || 60)));
    const id = 'room_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex');

    const emptyPlayer = (): ChallengePlayerState => ({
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
    });

    const room: ChallengeRoom = {
      id,
      hostKey: host.nameKey,
      hostName: host.name,
      guestKey: guest.nameKey,
      guestName: guest.name,
      guestAccepted: false,
      passage: safePassage,
      durationSeconds: safeDuration,
      status: 'lobby',
      startAtMs: 0,
      players: {
        [host.nameKey]: emptyPlayer(),
        [guest.nameKey]: emptyPlayer()
      },
      winnerKey: null,
      crownAwarded: false,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now()
    };

    this.data.rooms[id] = room;
    this.cleanupOldRooms();
    this.persist();
    return { ok: true, room };
  }

  private cleanupOldRooms(): void {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const [id, room] of Object.entries(this.data.rooms)) {
      if (room.updatedAtMs < cutoff) {
        delete this.data.rooms[id];
      }
    }
  }

  getRoom(roomId: string): ChallengeRoom | null {
    return this.data.rooms[roomId] || null;
  }

  getIncomingChallenges(userKey: string): ChallengeRoom[] {
    const cutoff = Date.now() - 60 * 60 * 1000;
    return Object.values(this.data.rooms)
      .filter(
        (r) =>
          r.guestKey === userKey &&
          r.status !== 'finished' &&
          !r.guestAccepted &&
          r.updatedAtMs > cutoff
      )
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  acceptChallenge(roomId: string, userKey: string): { ok: true; room: ChallengeRoom } | { ok: false; error: string; status: number } {
    const room = this.data.rooms[roomId];
    if (!room) return { ok: false, error: 'Challenge room not found.', status: 404 };
    if (room.guestKey !== userKey && room.hostKey !== userKey) {
      return { ok: false, error: 'You are not a participant in this room.', status: 403 };
    }
    if (room.guestKey === userKey) {
      room.guestAccepted = true;
    }
    room.updatedAtMs = Date.now();
    this.persist();
    return { ok: true, room };
  }

  declineChallenge(roomId: string, userKey: string): { ok: true; room: ChallengeRoom } | { ok: false; error: string; status: number } {
    const room = this.data.rooms[roomId];
    if (!room) return { ok: false, error: 'Challenge room not found.', status: 404 };
    if (room.guestKey !== userKey && room.hostKey !== userKey) {
      return { ok: false, error: 'Forbidden.', status: 403 };
    }
    delete this.data.rooms[roomId];
    this.persist();
    return { ok: true, room };
  }

  updateLobbySettings(
    roomId: string,
    userKey: string,
    patch: { passage?: Passage; durationSeconds?: number }
  ): { ok: true; room: ChallengeRoom } | { ok: false; error: string; status: number } {
    const room = this.data.rooms[roomId];
    if (!room) return { ok: false, error: 'Challenge room not found.', status: 404 };
    if (room.hostKey !== userKey && room.guestKey !== userKey) {
      return { ok: false, error: 'Forbidden.', status: 403 };
    }
    if (room.status !== 'lobby') {
      return { ok: false, error: 'Cannot edit passage or timer after race has started.', status: 409 };
    }
    if (patch.passage) {
      const txt = patch.passage.text?.trim() || '';
      if (txt.length < 15) {
        return { ok: false, error: 'Passage must be at least 15 characters.', status: 400 };
      }
      room.passage = {
        title: patch.passage.title?.trim() || 'Custom Passage',
        text: txt
      };
    }
    if (patch.durationSeconds !== undefined) {
      room.durationSeconds = Math.max(15, Math.min(3600, Math.round(Number(patch.durationSeconds) || 60)));
    }
    room.updatedAtMs = Date.now();
    this.persist();
    return { ok: true, room };
  }

  startRace(roomId: string, userKey: string): { ok: true; room: ChallengeRoom } | { ok: false; error: string; status: number } {
    const room = this.data.rooms[roomId];
    if (!room) return { ok: false, error: 'Challenge room not found.', status: 404 };
    if (room.hostKey !== userKey && room.guestKey !== userKey) {
      return { ok: false, error: 'Forbidden.', status: 403 };
    }
    if (room.status === 'racing') {
      return { ok: true, room };
    }
    if (room.status !== 'lobby') {
      return { ok: false, error: 'Race has already finished.', status: 409 };
    }
    room.status = 'racing';
    room.startAtMs = Date.now() + 3000;
    room.updatedAtMs = Date.now();
    this.persist();
    return { ok: true, room };
  }

  updateLiveProgress(
    roomId: string,
    userKey: string,
    typedText: string
  ): { ok: true; room: ChallengeRoom } | { ok: false; error: string; status: number } {
    const room = this.data.rooms[roomId];
    if (!room) return { ok: false, error: 'Challenge room not found.', status: 404 };
    if (room.hostKey !== userKey && room.guestKey !== userKey) {
      return { ok: false, error: 'Forbidden.', status: 403 };
    }
    if (room.status !== 'racing') {
      return { ok: true, room };
    }
    const pState = room.players[userKey];
    if (!pState || pState.finished) {
      return { ok: true, room };
    }
    const safeTyped = typeof typedText === 'string' ? typedText.slice(0, 20000) : '';
    const elapsed = Math.max(1, Math.min(room.durationSeconds, Math.round((Date.now() - room.startAtMs) / 1000)));
    const stats = computeSpeedsFromText(room.passage.text, safeTyped, elapsed);
    pState.keys = safeTyped.length;
    pState.words = stats.wordsCount;
    pState.netWpm = stats.net;
    pState.grossWpm = stats.gross;
    pState.errPct = stats.errPct;
    pState.full = stats.full;
    pState.half = stats.half;
    pState.typedText = safeTyped;
    pState.elapsed = elapsed;
    room.updatedAtMs = Date.now();
    return { ok: true, room };
  }

  submitRaceResult(
    roomId: string,
    userKey: string,
    typedText: string,
    paceHistory: PacePoint[]
  ): { ok: true; room: ChallengeRoom; winnerAwardedKey: string | null } | { ok: false; error: string; status: number } {
    const room = this.data.rooms[roomId];
    if (!room) return { ok: false, error: 'Challenge room not found.', status: 404 };
    if (room.hostKey !== userKey && room.guestKey !== userKey) {
      return { ok: false, error: 'Forbidden.', status: 403 };
    }
    const player = room.players[userKey];
    if (!player) return { ok: false, error: 'Player missing in room.', status: 400 };

    if (!player.finished) {
      const safeTyped = typeof typedText === 'string' ? typedText.slice(0, 20000) : '';
      const elapsed = room.startAtMs
        ? Math.max(1, Math.min(room.durationSeconds, Math.round((Date.now() - room.startAtMs) / 1000)))
        : room.durationSeconds;
      const stats = computeSpeedsFromText(room.passage.text, safeTyped, elapsed);

      const safePace = Array.isArray(paceHistory)
        ? paceHistory
            .filter((pt) => pt && typeof pt.sec === 'number' && typeof pt.net === 'number' && typeof pt.gross === 'number')
            .slice(0, 400)
        : [];
      if (safeTyped.length > 0 && (!safePace.length || safePace[safePace.length - 1].sec !== elapsed)) {
        safePace.push({ sec: elapsed, net: stats.net, gross: stats.gross });
      }

      player.keys = safeTyped.length;
      player.words = stats.wordsCount;
      player.netWpm = stats.net;
      player.grossWpm = stats.gross;
      player.errPct = stats.errPct;
      player.full = stats.full;
      player.half = stats.half;
      player.typedText = safeTyped;
      player.elapsed = elapsed;
      player.paceHistory = safePace;
      player.finished = true;
    }

    let winnerAwardedKey: string | null = null;
    const h = room.players[room.hostKey];
    const g = room.players[room.guestKey];
    if (h?.finished && g?.finished) {
      room.status = 'finished';
      if (!room.crownAwarded) {
        let winKey: string | null = null;
        if (h.netWpm > g.netWpm) winKey = room.hostKey;
        else if (g.netWpm > h.netWpm) winKey = room.guestKey;
        else if (h.words > g.words) winKey = room.hostKey;
        else if (g.words > h.words) winKey = room.guestKey;
        else if (h.errPct < g.errPct) winKey = room.hostKey;
        else if (g.errPct < h.errPct) winKey = room.guestKey;

        room.winnerKey = winKey;
        room.crownAwarded = true;
        if (winKey && this.data.accounts[winKey]) {
          this.data.accounts[winKey].progress.crowns += 1;
          this.data.accounts[winKey].progress.notifications.push(
            `👑 You won a Challenge Race and earned +1 Crown!`
          );
          winnerAwardedKey = winKey;
        }
      }
    }

    room.updatedAtMs = Date.now();
    this.persist();
    return { ok: true, room, winnerAwardedKey };
  }

  shareSoftServe(senderKey: string, recipientKey: string): { ok: true; senderProgress: UserProgress; recipientName: string } | { ok: false; error: string; status: number } {
    const sender = this.data.accounts[senderKey];
    const recipient = this.data.accounts[recipientKey];
    if (!sender) return { ok: false, error: 'Sender account not found.', status: 404 };
    if (!recipient) return { ok: false, error: 'Recipient account not found.', status: 404 };
    if (senderKey === recipientKey) return { ok: false, error: 'Cannot share with yourself.', status: 400 };
    if (sender.progress.servings <= 0) {
      return { ok: false, error: 'You do not have any soft serves to share.', status: 400 };
    }

    sender.progress.servings -= 1;
    recipient.progress.servings += 1;
    recipient.progress.notifications.push(`🍦 ${sender.name} shared 1 Soft Serve with you!`);
    this.persist();
    return { ok: true, senderProgress: sender.progress, recipientName: recipient.name };
  }
}
