import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import { AppStore } from './server/store.ts';
import type { PacePoint, Passage, UserProgress } from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const appStore = new AppStore();

const app = express();
app.use(express.json({ limit: '1mb' }));

const userSockets = new Map<string, Set<WebSocket>>();

function getOnlineKeys(): Set<string> {
  const online = new Set<string>();
  for (const [k, set] of userSockets.entries()) {
    if (set.size > 0) online.add(k);
  }
  return online;
}

function sendToUser(nameKey: string, payload: unknown): void {
  const sockets = userSockets.get(nameKey);
  if (!sockets) return;
  const raw = JSON.stringify(payload);
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
    }
  }
}

function broadcastRoom(room: { hostKey: string; guestKey: string }, type = 'room:updated', extra?: Record<string, unknown>): void {
  const payload = { type, room, serverNow: Date.now(), ...(extra || {}) };
  sendToUser(room.hostKey, payload);
  sendToUser(room.guestKey, payload);
}

interface AuthedRequest extends express.Request {
  userKey?: string;
}

function requireAuth(req: AuthedRequest, res: express.Response, next: express.NextFunction): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const userKey = appStore.verifyToken(token);
  if (!userKey) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  req.userKey = userKey;
  next();
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, serverNow: Date.now() });
});

app.post('/api/auth/register', (req, res) => {
  const { name, password } = req.body as { name?: unknown; password?: unknown };
  if (typeof name !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Name and password are required.' });
    return;
  }
  const result = appStore.registerAccount(name, password);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(201).json({ user: result.user, token: result.token });
});

app.post('/api/auth/login', (req, res) => {
  const { name, password } = req.body as { name?: unknown; password?: unknown };
  if (typeof name !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Name and password are required.' });
    return;
  }
  const result = appStore.loginAccount(name, password);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ user: result.user, token: result.token });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const acc = req.userKey ? appStore.getAccount(req.userKey) : null;
  if (!acc) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({
    user: {
      name: acc.name,
      nameKey: acc.nameKey,
      progress: acc.progress
    }
  });
});

app.put('/api/progress', requireAuth, (req: AuthedRequest, res) => {
  const userKey = req.userKey!;
  const body = req.body as Partial<UserProgress>;
  const updated = appStore.updateProgress(userKey, body);
  if (!updated) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ progress: updated });
});

app.get('/api/users/search', requireAuth, (req: AuthedRequest, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  const users = appStore.searchAccounts(req.userKey!, q, getOnlineKeys());
  res.json({ users });
});

app.get('/api/challenges/incoming', requireAuth, (req: AuthedRequest, res) => {
  const rooms = appStore.getIncomingChallenges(req.userKey!);
  res.json({ rooms, serverNow: Date.now() });
});

app.get('/api/challenges/:id', requireAuth, (req: AuthedRequest, res) => {
  const room = appStore.getRoom(String(req.params.id));
  if (!room) {
    res.status(404).json({ error: 'Challenge room not found.' });
    return;
  }
  if (room.hostKey !== req.userKey && room.guestKey !== req.userKey) {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  res.json({ room, serverNow: Date.now() });
});

app.post('/api/challenges', requireAuth, (req: AuthedRequest, res) => {
  const { opponentKey, passage, durationSeconds } = req.body as {
    opponentKey?: unknown;
    passage?: Passage;
    durationSeconds?: unknown;
  };
  if (typeof opponentKey !== 'string' || !opponentKey.trim()) {
    res.status(400).json({ error: 'Opponent is required.' });
    return;
  }
  const result = appStore.createChallengeRoom(
    req.userKey!,
    opponentKey.trim().toLowerCase(),
    passage,
    typeof durationSeconds === 'number' ? durationSeconds : 60
  );
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  sendToUser(result.room.guestKey, {
    type: 'challenge:invite',
    room: result.room,
    serverNow: Date.now()
  });
  res.status(201).json({ room: result.room, serverNow: Date.now() });
});

app.post('/api/challenges/:id/accept', requireAuth, (req: AuthedRequest, res) => {
  const result = appStore.acceptChallenge(String(req.params.id), req.userKey!);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  broadcastRoom(result.room, 'room:updated');
  res.json({ room: result.room, serverNow: Date.now() });
});

app.post('/api/challenges/:id/decline', requireAuth, (req: AuthedRequest, res) => {
  const result = appStore.declineChallenge(String(req.params.id), req.userKey!);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  sendToUser(result.room.hostKey, {
    type: 'challenge:declined',
    roomId: result.room.id,
    guestName: result.room.guestName
  });
  res.json({ ok: true });
});

app.patch('/api/challenges/:id', requireAuth, (req: AuthedRequest, res) => {
  const { passage, durationSeconds } = req.body as { passage?: Passage; durationSeconds?: number };
  const result = appStore.updateLobbySettings(String(req.params.id), req.userKey!, { passage, durationSeconds });
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  broadcastRoom(result.room, 'room:updated');
  res.json({ room: result.room, serverNow: Date.now() });
});

app.post('/api/challenges/:id/start', requireAuth, (req: AuthedRequest, res) => {
  const result = appStore.startRace(String(req.params.id), req.userKey!);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  broadcastRoom(result.room, 'room:updated');
  res.json({ room: result.room, serverNow: Date.now() });
});

app.post('/api/challenges/:id/progress', requireAuth, (req: AuthedRequest, res) => {
  const { typedText } = req.body as { typedText?: unknown };
  const result = appStore.updateLiveProgress(
    String(req.params.id),
    req.userKey!,
    typeof typedText === 'string' ? typedText : ''
  );
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  broadcastRoom(result.room, 'room:updated');
  res.json({ room: result.room, serverNow: Date.now() });
});

app.post('/api/challenges/:id/submit', requireAuth, (req: AuthedRequest, res) => {
  const { typedText, paceHistory } = req.body as { typedText?: unknown; paceHistory?: PacePoint[] };
  const result = appStore.submitRaceResult(
    String(req.params.id),
    req.userKey!,
    typeof typedText === 'string' ? typedText : '',
    Array.isArray(paceHistory) ? paceHistory : []
  );
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  broadcastRoom(result.room, 'room:updated');
  if (result.winnerAwardedKey) {
    const winnerAcc = appStore.getAccount(result.winnerAwardedKey);
    if (winnerAcc) {
      sendToUser(result.winnerAwardedKey, {
        type: 'user:progress',
        progress: winnerAcc.progress
      });
    }
  }
  res.json({ room: result.room, serverNow: Date.now() });
});

app.post('/api/gifts/share', requireAuth, (req: AuthedRequest, res) => {
  const { recipientKey } = req.body as { recipientKey?: unknown };
  if (typeof recipientKey !== 'string' || !recipientKey.trim()) {
    res.status(400).json({ error: 'Recipient is required.' });
    return;
  }
  const cleanRecipient = recipientKey.trim().toLowerCase();
  const result = appStore.shareSoftServe(req.userKey!, cleanRecipient);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  const recAcc = appStore.getAccount(cleanRecipient);
  if (recAcc) {
    sendToUser(cleanRecipient, {
      type: 'user:progress',
      progress: recAcc.progress
    });
  }
  res.json({ progress: result.senderProgress, recipientName: result.recipientName });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const idx = path.join(distDir, 'index.html');
      if (fs.existsSync(idx)) {
        res.sendFile(idx);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const token = reqUrl.searchParams.get('token');
    const userKey = appStore.verifyToken(token);
    if (!userKey) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    let set = userSockets.get(userKey);
    if (!set) {
      set = new Set<WebSocket>();
      userSockets.set(userKey, set);
    }
    set.add(ws);

    const incoming = appStore.getIncomingChallenges(userKey);
    ws.send(JSON.stringify({ type: 'ws:ready', incoming, serverNow: Date.now() }));

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; roomId?: string; typedText?: string };
        if (msg.type === 'challenge:progress' && typeof msg.roomId === 'string') {
          const res = appStore.updateLiveProgress(
            msg.roomId,
            userKey,
            typeof msg.typedText === 'string' ? msg.typedText : ''
          );
          if (res.ok) {
            broadcastRoom(res.room, 'room:updated');
          }
        } else if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', serverNow: Date.now() }));
        }
      } catch {
        // Ignore malformed client payloads
      }
    });

    ws.on('close', () => {
      const current = userSockets.get(userKey);
      if (current) {
        current.delete(ws);
        if (current.size === 0) {
          userSockets.delete(userKey);
        }
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`JCA Typing Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
