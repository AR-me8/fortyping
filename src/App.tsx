import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PASSAGES, pickRandomPassage } from './data/passages';
import type {
  AuthenticatedUser,
  ChallengeRoom,
  FontStyleId,
  PacePoint,
  Passage,
  PlacedBadge,
  ScreenName,
  SpeedStats,
  UserProgress
} from './types';
import {
  CROWN_SELL_COINS,
  FIXED_PRICE,
  analyzeMistakes,
  calculateCoinDelta,
  computeSpeedsFromText,
  roundCoins
} from './utils/typingEngine';
import { soundEngine } from './utils/sound';
import { WelcomeScreen } from './components/WelcomeScreen';
import { IceCreamScreen } from './components/IceCreamScreen';
import { PracticeScreen } from './components/PracticeScreen';
import { ResultsScreen } from './components/ResultsScreen';
import { ChallengeScreen } from './components/ChallengeScreen';
import { ChallengeResultsScreen } from './components/ChallengeResultsScreen';
import { AuthStatsModal } from './components/AuthStatsModal';
import { ChallengeSearchModal } from './components/ChallengeSearchModal';
import { ShareIceModal } from './components/ShareIceModal';
import { PassageModal } from './components/PassageModal';
import { TimerModal } from './components/TimerModal';

const DEFAULT_PROGRESS: UserProgress = {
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

interface LastPracticeResult {
  passageTitle: string;
  stats: SpeedStats;
  keys: number;
  elapsed: number;
  coinDelta: number;
  coinReason: string;
  untimed: boolean;
  paceHistory: PacePoint[];
}

export default function App() {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [guestProgress, setGuestProgress] = useState<UserProgress>(DEFAULT_PROGRESS);

  const [screen, setScreen] = useState<ScreenName>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1') {
      return 'practice';
    }
    return 'welcome';
  });
  const [origin, setOrigin] = useState<'welcome' | 'icecream'>('welcome');

  const [passage, setPassage] = useState<Passage>(() => PASSAGES[0]);
  const [fontStyle, setFontStyle] = useState<FontStyleId>('times');
  const [zoom, setZoom] = useState<number>(100);
  const [chFontStyle, setChFontStyle] = useState<FontStyleId>('times');
  const [chZoom, setChZoom] = useState<number>(100);

  const [pendingCoinDrop, setPendingCoinDrop] = useState(0);
  const [lastResult, setLastResult] = useState<LastPracticeResult | null>(null);
  const [practiceRunId, setPracticeRunId] = useState(0);

  const [incomingChallenges, setIncomingChallenges] = useState<ChallengeRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<ChallengeRoom | null>(null);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);

  // Modals
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'auth' | 'stats'>('auth');
  const [authModalNotice, setAuthModalNotice] = useState('');
  const [challengeModalOpen, setChallengeModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [passageModalTarget, setPassageModalTarget] = useState<'practice' | 'challenge' | null>(null);
  const [timerModalTarget, setTimerModalTarget] = useState<'practice' | 'challenge' | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const tokenRef = useRef<string | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  useEffect(() => {
    activeRoomIdRef.current = activeRoom?.id || null;
  }, [activeRoom?.id]);

  const progress = user ? user.progress : guestProgress;

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', Boolean(progress.isDark));
  }, [progress.isDark]);

  // Sync exam hall ambient audio
  useEffect(() => {
    const shouldPlay = Boolean(progress.soundEnabled) && (screen === 'practice' || screen === 'challenge');
    soundEngine.syncHallSound(shouldPlay);
    return () => {
      soundEngine.syncHallSound(false);
    };
  }, [progress.soundEnabled, screen]);

  const updateProgress = useCallback(
    (updater: (prev: UserProgress) => UserProgress) => {
      if (user && tokenRef.current) {
        setUser((prevUser) => {
          if (!prevUser) return prevUser;
          const nextProg = updater(prevUser.progress);
          fetch('/api/progress', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${tokenRef.current}`
            },
            body: JSON.stringify(nextProg)
          }).catch(() => {});
          return { ...prevUser, progress: nextProg };
        });
      } else {
        setGuestProgress((prev) => updater(prev));
      }
    },
    [user]
  );

  // WebSocket connection + reconnect + fallback incoming poll when logged in
  useEffect(() => {
    if (!token) {
      wsRef.current?.close();
      wsRef.current = null;
      setIncomingChallenges([]);
      return;
    }

    let closedByUser = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let backoffMs = 800;

    const syncStateOverHttp = async () => {
      try {
        const res = await fetch('/api/challenges/incoming', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data.serverNow === 'number') {
            setServerClockOffsetMs(data.serverNow - Date.now());
          }
          setIncomingChallenges(data.rooms || []);
        }
        if (activeRoomIdRef.current) {
          const rRes = await fetch(`/api/challenges/${activeRoomIdRef.current}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (rRes.ok) {
            const rData = await rRes.json();
            if (typeof rData.serverNow === 'number') {
              setServerClockOffsetMs(rData.serverNow - Date.now());
            }
            if (rData.room) setActiveRoom(rData.room);
          }
        }
      } catch {
        // Ignore transient errors
      }
    };

    const connect = () => {
      if (closedByUser) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        backoffMs = 800;
        syncStateOverHttp();
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (typeof msg.serverNow === 'number') {
            setServerClockOffsetMs(msg.serverNow - Date.now());
          }
          if (msg.type === 'ws:ready') {
            setIncomingChallenges(msg.incoming || []);
          } else if (msg.type === 'challenge:invite' && msg.room) {
            setIncomingChallenges((prev) => {
              if (prev.some((r) => r.id === msg.room.id)) return prev;
              return [msg.room, ...prev];
            });
          } else if (msg.type === 'challenge:declined' && msg.roomId) {
            setIncomingChallenges((prev) => prev.filter((r) => r.id !== msg.roomId));
            setActiveRoom((prev) => (prev && prev.id === msg.roomId ? null : prev));
          } else if (msg.type === 'room:updated' && msg.room) {
            setIncomingChallenges((prev) =>
              msg.room.guestAccepted || msg.room.status === 'finished'
                ? prev.filter((r) => r.id !== msg.room.id)
                : prev.map((r) => (r.id === msg.room.id ? msg.room : r))
            );
            setActiveRoom((prev) => (prev && prev.id === msg.room.id ? msg.room : prev));
          } else if (msg.type === 'user:progress' && msg.progress) {
            setUser((prev) => (prev ? { ...prev, progress: msg.progress } : prev));
          }
        } catch {
          // Ignore malformed WS payloads
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null;
        if (!closedByUser) {
          reconnectTimer = setTimeout(() => {
            backoffMs = Math.min(8000, backoffMs * 1.5);
            connect();
          }, backoffMs);
        }
      };
    };

    connect();
    return () => {
      closedByUser = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [token]);

  const handleAuthSuccess = (nextUser: AuthenticatedUser, nextToken: string) => {
    setUser(nextUser);
    setToken(nextToken);
    setAuthModalOpen(false);
    setAuthModalNotice('');
  };

  const handleSignOut = () => {
    setUser(null);
    setToken(null);
    setActiveRoom(null);
    setIncomingChallenges([]);
    setScreen('welcome');
  };

  const handleGoChallenge = () => {
    if (!user || !token) {
      setAuthModalTab('auth');
      setAuthModalNotice('Please sign in or create an account first to challenge your friend.');
      setAuthModalOpen(true);
      return;
    }
    setChallengeModalOpen(true);
  };

  const handleOpenShare = () => {
    if (progress.servings <= 0) return;
    if (!user || !token) {
      setAuthModalTab('auth');
      setAuthModalNotice('Please sign in first to share a soft serve with another user.');
      setAuthModalOpen(true);
      return;
    }
    setShareModalOpen(true);
  };

  const handleChallengeUser = async (opponentKey: string) => {
    if (!token) throw new Error('Not signed in.');
    const res = await fetch('/api/challenges', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        opponentKey,
        passage,
        durationSeconds: 60
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not create challenge.');
    if (typeof data.serverNow === 'number') {
      setServerClockOffsetMs(data.serverNow - Date.now());
    }
    setChallengeModalOpen(false);
    setActiveRoom(data.room);
    setScreen('challenge');
  };

  const handleAcceptChallenge = async (room: ChallengeRoom) => {
    if (!token) return;
    const res = await fetch(`/api/challenges/${room.id}/accept`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (res.ok && data.room) {
      if (typeof data.serverNow === 'number') {
        setServerClockOffsetMs(data.serverNow - Date.now());
      }
      setIncomingChallenges((prev) => prev.filter((r) => r.id !== room.id));
      setActiveRoom(data.room);
      setScreen('challenge');
    }
  };

  const handleDeclineChallenge = async (roomId: string) => {
    if (!token) return;
    await fetch(`/api/challenges/${roomId}/decline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    }).catch(() => {});
    setIncomingChallenges((prev) => prev.filter((r) => r.id !== roomId));
  };

  const handleShareWithUser = async (recipientKey: string) => {
    if (!token) throw new Error('Not signed in.');
    const res = await fetch('/api/gifts/share', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ recipientKey })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not share soft serve.');
    soundEngine.playChime(progress.soundEnabled);
    setUser((prev) => (prev ? { ...prev, progress: data.progress } : prev));
    setShareModalOpen(false);
  };

  const handlePracticeSubmit = ({
    typedText,
    elapsedSec,
    paceHistory
  }: {
    typedText: string;
    elapsedSec: number;
    paceHistory: PacePoint[];
  }) => {
    const untimed = progress.durationSeconds === 0;
    const keys = typedText.length;
    const stats: SpeedStats = untimed
      ? { gross: 0, net: 0, ...analyzeMistakes(passage.text, typedText) }
      : computeSpeedsFromText(passage.text, typedText, Math.max(1, elapsedSec));
    const iceEnabled = progress.saveForIceCream !== false;

    let coinDelta = 0;
    let coinReason = '';
    if (untimed) {
      coinReason = 'No Timer (Practice Mode) — time & ₹ are not counted.';
    } else if (!iceEnabled) {
      coinReason = 'Saving for Ice Cream is switched OFF.';
    } else if (keys <= 0) {
      coinReason = 'No text typed (₹0.00).';
    } else {
      const rawDelta = calculateCoinDelta(stats.net, keys, progress.targetWpm);
      if (rawDelta >= 0) {
        coinDelta = rawDelta;
        coinReason = `Reached ${stats.net} WPM (≥ ${progress.targetWpm} WPM target): +₹${rawDelta.toFixed(2)} added.`;
      } else {
        const before = progress.jarCoins;
        const after = Math.max(0, roundCoins(before + rawDelta));
        coinDelta = roundCoins(after - before);
        coinReason = `Scored ${stats.net} WPM (below ${progress.targetWpm} WPM target): −₹${Math.abs(coinDelta).toFixed(2)} deducted.`;
      }
    }

    const finalPace = [...paceHistory];
    if (!untimed && keys > 0 && (!finalPace.length || finalPace[finalPace.length - 1].sec !== elapsedSec)) {
      finalPace.push({ sec: elapsedSec, net: stats.net, gross: stats.gross });
    }

    if (coinDelta > 0) {
      setPendingCoinDrop((c) => roundCoins(c + coinDelta));
    }

    updateProgress((prev) => ({
      ...prev,
      jarCoins: Math.max(0, roundCoins(prev.jarCoins + coinDelta)),
      lastCoinNote: !untimed && iceEnabled && keys > 0 ? coinReason : prev.lastCoinNote,
      totalTests: prev.totalTests + 1,
      bestNetWpm: untimed ? prev.bestNetWpm : Math.max(prev.bestNetWpm, stats.net),
      scores: [
        {
          passageTitle: passage.title + (untimed ? ' (Practice)' : ''),
          netWpm: untimed ? 0 : stats.net,
          grossWpm: untimed ? 0 : stats.gross,
          errorPct: stats.errPct,
          coinsEarned: coinDelta,
          untimed,
          createdAtMs: Date.now()
        },
        ...(prev.scores || [])
      ].slice(0, 50)
    }));

    setLastResult({
      passageTitle: passage.title,
      stats,
      keys,
      elapsed: elapsedSec,
      coinDelta,
      coinReason,
      untimed,
      paceHistory: finalPace
    });
    setScreen('results');
  };

  const handleLobbyUpdate = async (patch: { passage?: Passage; durationSeconds?: number }) => {
    if (!token || !activeRoom) return;
    const res = await fetch(`/api/challenges/${activeRoom.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(patch)
    });
    const data = await res.json();
    if (res.ok && data.room) {
      setActiveRoom(data.room);
    }
  };

  const handleStartRace = async () => {
    if (!token || !activeRoom) return;
    const res = await fetch(`/api/challenges/${activeRoom.id}/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (res.ok && data.room) {
      if (typeof data.serverNow === 'number') {
        setServerClockOffsetMs(data.serverNow - Date.now());
      }
      setActiveRoom(data.room);
    }
  };

  const handleSendChallengeProgress = useCallback(
    (typedText: string) => {
      if (!activeRoomIdRef.current) return;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'challenge:progress',
            roomId: activeRoomIdRef.current,
            typedText
          })
        );
      } else if (tokenRef.current) {
        fetch(`/api/challenges/${activeRoomIdRef.current}/progress`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenRef.current}`
          },
          body: JSON.stringify({ typedText })
        }).catch(() => {});
      }
    },
    []
  );

  const handleSubmitChallengeRace = useCallback(async (typedText: string, paceHistory: PacePoint[]) => {
    if (!tokenRef.current || !activeRoomIdRef.current) return;
    const res = await fetch(`/api/challenges/${activeRoomIdRef.current}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenRef.current}`
      },
      body: JSON.stringify({ typedText, paceHistory })
    });
    const data = await res.json();
    if (res.ok && data.room) {
      setActiveRoom(data.room);
      setScreen('challenge-results');
      // Refresh user progress in case crown was awarded
      const meRes = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${tokenRef.current}` }
      });
      if (meRes.ok) {
        const meData = await meRes.json();
        if (meData.user) setUser(meData.user);
      }
    }
  }, []);

  return (
    <>
      {screen === 'welcome' ? (
        <WelcomeScreen
          user={user}
          progress={progress}
          incomingChallenges={incomingChallenges}
          onGoPractice={() => {
            setOrigin('welcome');
            setPracticeRunId((n) => n + 1);
            setScreen('practice');
          }}
          onGoChallenge={handleGoChallenge}
          onGoIceCream={() => setScreen('icecream')}
          onOpenShare={handleOpenShare}
          onOpenAuth={() => {
            setAuthModalTab('auth');
            setAuthModalNotice('');
            setAuthModalOpen(true);
          }}
          onOpenStats={() => {
            setAuthModalTab('stats');
            setAuthModalNotice('');
            setAuthModalOpen(true);
          }}
          onToggleTheme={() => updateProgress((p) => ({ ...p, isDark: !p.isDark }))}
          onToggleSaveIce={() =>
            updateProgress((p) => ({ ...p, saveForIceCream: !(p.saveForIceCream !== false) }))
          }
          onAcceptChallenge={handleAcceptChallenge}
          onDeclineChallenge={handleDeclineChallenge}
          onDismissGift={() =>
            updateProgress((p) => ({ ...p, notifications: (p.notifications || []).slice(1) }))
          }
          onPlaceBadge={(type) => {
            soundEngine.playChime(progress.soundEnabled);
            updateProgress((p) => {
              if (type === 'crown' && p.crowns <= 0) return p;
              if (type === 'icecream' && p.servings <= 0) return p;
              const offset = (p.placedBadges.length % 5) * 6;
              const nextBadge: PlacedBadge = {
                id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                type,
                xPct: 68 + (offset % 18),
                yPct: 24 + offset
              };
              return {
                ...p,
                crowns: type === 'crown' ? p.crowns - 1 : p.crowns,
                servings: type === 'icecream' ? p.servings - 1 : p.servings,
                placedBadges: [...p.placedBadges, nextBadge]
              };
            });
          }}
          onRemovePlacedBadge={(badge) =>
            updateProgress((p) => ({
              ...p,
              placedBadges: p.placedBadges.filter((b) => b.id !== badge.id),
              crowns: badge.type === 'crown' ? p.crowns + 1 : p.crowns,
              servings: badge.type === 'icecream' ? p.servings + 1 : p.servings
            }))
          }
          onUpdatePlacedBadges={(badges) => updateProgress((p) => ({ ...p, placedBadges: badges }))}
          onSellCrown={() => {
            updateProgress((p) => {
              if (p.crowns <= 0) return p;
              return {
                ...p,
                crowns: p.crowns - 1,
                jarCoins: roundCoins(p.jarCoins + CROWN_SELL_COINS)
              };
            });
            setPendingCoinDrop((c) => roundCoins(c + CROWN_SELL_COINS));
          }}
        />
      ) : null}

      {screen === 'icecream' ? (
        <IceCreamScreen
          progress={progress}
          pendingCoinDrop={pendingCoinDrop}
          onClearPendingCoinDrop={() => setPendingCoinDrop(0)}
          onBack={() => setScreen('welcome')}
          onToggleSaveIce={() =>
            updateProgress((p) => ({ ...p, saveForIceCream: !(p.saveForIceCream !== false) }))
          }
          onSetTargetWpm={(wpm) => updateProgress((p) => ({ ...p, targetWpm: wpm }))}
          onBuySoftServe={() => {
            if (progress.jarCoins < FIXED_PRICE) return false;
            soundEngine.playChime(progress.soundEnabled);
            updateProgress((p) => ({
              ...p,
              jarCoins: roundCoins(p.jarCoins - FIXED_PRICE),
              servings: p.servings + 1
            }));
            return true;
          }}
          onOpenShare={handleOpenShare}
          onStartTypingRound={() => {
            setOrigin('icecream');
            setPracticeRunId((n) => n + 1);
            setScreen('practice');
          }}
        />
      ) : null}

      {screen === 'practice' ? (
        <PracticeScreen
          key={practiceRunId}
          origin={origin}
          progress={progress}
          passage={passage}
          fontStyle={fontStyle}
          zoom={zoom}
          onBack={() => setScreen(origin)}
          onOpenPassageModal={() => setPassageModalTarget('practice')}
          onPickRandomPassage={() => setPassage((cur) => pickRandomPassage(cur.title))}
          onOpenTimerModal={() => setTimerModalTarget('practice')}
          onChangeFontStyle={setFontStyle}
          onChangeZoom={setZoom}
          onToggleSound={() => updateProgress((p) => ({ ...p, soundEnabled: !p.soundEnabled }))}
          onToggleTheme={() => updateProgress((p) => ({ ...p, isDark: !p.isDark }))}
          onSubmitTest={handlePracticeSubmit}
        />
      ) : null}

      {screen === 'results' && lastResult ? (
        <ResultsScreen
          passageTitle={lastResult.passageTitle}
          stats={lastResult.stats}
          keys={lastResult.keys}
          elapsed={lastResult.elapsed}
          coinDelta={lastResult.coinDelta}
          coinReason={lastResult.coinReason}
          untimed={lastResult.untimed}
          paceHistory={lastResult.paceHistory}
          progress={progress}
          onBackWelcome={() => setScreen('welcome')}
          onOpenIceCream={() => setScreen('icecream')}
          onRetake={() => {
            setPracticeRunId((n) => n + 1);
            setScreen('practice');
          }}
        />
      ) : null}

      {screen === 'challenge' && activeRoom && user ? (
        <ChallengeScreen
          room={activeRoom}
          meKey={user.nameKey}
          progress={progress}
          serverClockOffsetMs={serverClockOffsetMs}
          fontStyle={chFontStyle}
          zoom={chZoom}
          onLeave={() => {
            setActiveRoom(null);
            setScreen('welcome');
          }}
          onOpenPassageModal={() => setPassageModalTarget('challenge')}
          onPickRandomLobbyPassage={() => {
            const next = pickRandomPassage(activeRoom.passage.title);
            handleLobbyUpdate({ passage: next });
          }}
          onOpenTimerModal={() => setTimerModalTarget('challenge')}
          onChangeFontStyle={setChFontStyle}
          onChangeZoom={setChZoom}
          onToggleSound={() => updateProgress((p) => ({ ...p, soundEnabled: !p.soundEnabled }))}
          onToggleTheme={() => updateProgress((p) => ({ ...p, isDark: !p.isDark }))}
          onStartRace={handleStartRace}
          onSendProgress={handleSendChallengeProgress}
          onSubmitRace={handleSubmitChallengeRace}
        />
      ) : null}

      {screen === 'challenge-results' && activeRoom && user ? (
        <ChallengeResultsScreen
          room={activeRoom}
          meKey={user.nameKey}
          myName={user.name}
          onRematch={() => {
            const oppKey = activeRoom.hostKey === user.nameKey ? activeRoom.guestKey : activeRoom.hostKey;
            handleChallengeUser(oppKey).catch(() => {});
          }}
          onBackHome={() => {
            setActiveRoom(null);
            setScreen('welcome');
          }}
        />
      ) : null}

      <AuthStatsModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        user={user}
        progress={progress}
        initialNotice={authModalNotice}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        onSignOut={handleSignOut}
      />

      <ChallengeSearchModal
        isOpen={challengeModalOpen}
        token={token}
        onClose={() => setChallengeModalOpen(false)}
        onChallengeUser={handleChallengeUser}
      />

      <ShareIceModal
        isOpen={shareModalOpen}
        servings={progress.servings}
        token={token}
        onClose={() => setShareModalOpen(false)}
        onShareWithUser={handleShareWithUser}
      />

      <PassageModal
        isOpen={passageModalTarget !== null}
        initialPassage={
          passageModalTarget === 'challenge' && activeRoom ? activeRoom.passage : passage
        }
        onClose={() => setPassageModalTarget(null)}
        onSave={(nextPassage) => {
          const target = passageModalTarget;
          setPassageModalTarget(null);
          if (target === 'challenge') {
            handleLobbyUpdate({ passage: nextPassage });
          } else {
            setPassage(nextPassage);
          }
        }}
      />

      <TimerModal
        isOpen={timerModalTarget !== null}
        initialSeconds={
          timerModalTarget === 'challenge' && activeRoom
            ? activeRoom.durationSeconds
            : progress.durationSeconds
        }
        allowNoTimer={timerModalTarget === 'practice'}
        onClose={() => setTimerModalTarget(null)}
        onApply={(seconds) => {
          const target = timerModalTarget;
          setTimerModalTarget(null);
          if (target === 'challenge') {
            handleLobbyUpdate({ durationSeconds: seconds });
          } else {
            updateProgress((p) => ({ ...p, durationSeconds: seconds }));
          }
        }}
      />

      {incomingChallenges.length > 0 && screen !== 'welcome' && screen !== 'challenge' ? (
        <div
          role="region"
          aria-label="Incoming challenge invite"
          className="fixed right-4 bottom-4 z-40 flex max-w-md flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--amber-border)] bg-[var(--surface)] p-4 shadow-xl"
        >
          <div className="min-w-0">
            <div className="text-sm font-bold text-[var(--text)]">
              🏆 {incomingChallenges[0].hostName} invited you to a Typing Race!
            </div>
            <div className="truncate text-xs text-[var(--muted)]">
              Passage: {incomingChallenges[0].passage.title}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleAcceptChallenge(incomingChallenges[0])}
              className="min-h-[38px] rounded-xl bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)]"
            >
              Accept Race
            </button>
            <button
              type="button"
              onClick={() => handleDeclineChallenge(incomingChallenges[0].id)}
              className="min-h-[38px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface-alt)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:opacity-90"
            >
              Decline
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
