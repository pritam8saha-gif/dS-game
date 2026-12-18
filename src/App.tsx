import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { AdminView } from './components/AdminView.tsx';
import { AppHeader, type AppView } from './components/AppHeader.tsx';
import { ArenaView } from './components/ArenaView.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { LobbyView } from './components/LobbyView.tsx';
import { PlayerProfileModal } from './components/PlayerProfileModal.tsx';
import type { GameId, LobbySnapshot, PlayerProfile, RoomGameType, RoomState } from './types.ts';
import { soundEngine } from './utils/sound.ts';

function getInitialView(): AppView {
  if (typeof window !== 'undefined') {
    if (window.location.pathname === '/admin') return 'admin';
    if (window.location.pathname === '/arena') return 'arena';
  }
  return 'lobby';
}

export default function App() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [user, setUser] = useState<PlayerProfile | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);

  const [currentView, setCurrentView] = useState<AppView>(getInitialView);
  const [snapshot, setSnapshot] = useState<LobbySnapshot | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [soloGame, setSoloGame] = useState<Exclude<GameId, 'trivia'> | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [inspectedPlayer, setInspectedPlayer] = useState<PlayerProfile | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname === '/admin') {
        setCurrentView('admin');
      } else if (window.location.pathname === '/arena') {
        setCurrentView('arena');
      } else {
        setCurrentView('lobby');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((view: AppView) => {
    setCurrentView(view);
    setRoomError(null);
    const targetPath = view === 'admin' ? '/admin' : view === 'arena' ? '/arena' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/me', { credentials: 'include' });
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setUser(data.user);
            if (data.token) setAuthToken(data.token);
          }
        }
      } catch {
        // Stay unauthenticated
      } finally {
        if (active) setCheckingSession(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user || !user.profileCompleted) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    const socket = io({
      withCredentials: true,
      auth: authToken ? { token: authToken } : undefined,
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('lobby:update', (nextSnapshot: LobbySnapshot) => {
      setSnapshot(nextSnapshot);
    });

    socket.on('room:joined', (nextRoom: RoomState) => {
      setSoloGame(null);
      setRoom(nextRoom);
      setRoomError(null);
      navigate('arena');
    });

    socket.on('room:state', (nextRoom: RoomState) => {
      setRoom(nextRoom);
    });

    socket.on('room:error', (payload: { message?: string }) => {
      setRoomError(payload?.message || 'Unable to join room.');
    });

    socket.on('user:updated', (updatedUser: PlayerProfile) => {
      setUser(updatedUser);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user?.id, user?.profileCompleted, authToken, navigate]);

  const handleAuthenticated = (authedUser: PlayerProfile, token?: string) => {
    setUser(authedUser);
    if (token) setAuthToken(token);
  };

  const handleLogout = async () => {
    try {
      const headers: Record<string, string> = {
        'X-Requested-With': 'GuessAndClash',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      await fetch('/api/auth/logout', { method: 'POST', headers, credentials: 'include' });
    } catch {
      // ignore
    }
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setInspectedPlayer(null);
    setRoom(null);
    setSoloGame(null);
    setSnapshot(null);
    setAuthToken(null);
    setUser(null);
    navigate('lobby');
  };

  const handleToggleSound = () => {
    setSoundOn((prev) => {
      const next = !prev;
      soundEngine.enabled = next;
      return next;
    });
  };

  const handleQuickJoin = (gameType: RoomGameType = 'trivia') => {
    setRoomError(null);
    setSoloGame(null);
    socketRef.current?.emit('lobby:quick_join', { gameType });
  };

  const handleCreatePrivateRoom = (gameType: RoomGameType = 'trivia') => {
    setRoomError(null);
    setSoloGame(null);
    socketRef.current?.emit('lobby:create_private', { gameType });
  };

  const handleJoinRoomCode = (code: string) => {
    setRoomError(null);
    setSoloGame(null);
    socketRef.current?.emit('lobby:join_code', code);
  };

  const handlePlaySoloGame = (gameId: Exclude<GameId, 'trivia'>) => {
    setRoomError(null);
    if (room) {
      socketRef.current?.emit('room:leave', room.code);
      setRoom(null);
    }
    setSoloGame(gameId);
    navigate('arena');
  };

  const handleExitSoloGame = () => {
    setSoloGame(null);
    navigate('lobby');
  };

  const handleRecordSoloResult = useCallback(
    async (gameTitle: string, score: number, won: boolean, coinsEarned: number) => {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GuessAndClash',
        };
        if (authToken) headers.Authorization = `Bearer ${authToken}`;
        const res = await fetch('/api/matches/record', {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify({ gameTitle, score, won, coinsEarned }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.user) setUser(data.user);
        }
      } catch {
        // ignore network hiccup
      }
    },
    [authToken]
  );

  const handleStartMatch = (code: string) => {
    setRoomError(null);
    socketRef.current?.emit('room:start', code);
  };

  const handleSubmitAnswer = (code: string, optionIndex: number) => {
    socketRef.current?.emit('room:answer', { code, optionIndex });
  };

  const handleMultiplayerAction = (code: string, action: Record<string, unknown>) => {
    socketRef.current?.emit('game:action', { code, action });
  };

  const handlePlayAgain = (code: string) => {
    socketRef.current?.emit('room:play_again', code);
  };

  const handleLeaveRoom = (code: string) => {
    socketRef.current?.emit('room:leave', code);
    setRoom(null);
    navigate('lobby');
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-body-md">
        Loading Guess &amp; Clash...
      </div>
    );
  }

  if (!user || !user.profileCompleted) {
    return (
      <AuthScreen
        initialStep={user && !user.profileCompleted ? 'profile' : 'phone'}
        initialUser={user}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        currentView={currentView}
        onNavigate={navigate}
        user={user}
        roomCode={room?.code ?? null}
        soundOn={soundOn}
        onToggleSound={handleToggleSound}
        onOpenSelfProfile={() => setInspectedPlayer(user)}
      />

      {currentView === 'lobby' && (
        <LobbyView
          user={user}
          snapshot={snapshot}
          roomError={roomError}
          onQuickJoin={handleQuickJoin}
          onCreatePrivateRoom={handleCreatePrivateRoom}
          onJoinRoomCode={handleJoinRoomCode}
          onPlaySoloGame={handlePlaySoloGame}
          onInspectPlayer={(p) => setInspectedPlayer(p)}
        />
      )}

      {currentView === 'arena' && (
        <ArenaView
          user={user}
          room={room}
          soloGame={soloGame}
          roomError={roomError}
          onQuickJoin={handleQuickJoin}
          onCreatePrivateRoom={handleCreatePrivateRoom}
          onJoinRoomCode={handleJoinRoomCode}
          onPlaySoloGame={handlePlaySoloGame}
          onExitSoloGame={handleExitSoloGame}
          onStartMatch={handleStartMatch}
          onSubmitAnswer={handleSubmitAnswer}
          onMultiplayerAction={handleMultiplayerAction}
          onPlayAgain={handlePlayAgain}
          onLeaveRoom={handleLeaveRoom}
          onRecordSoloResult={handleRecordSoloResult}
        />
      )}

      {currentView === 'admin' && <AdminView authToken={authToken} />}

      <PlayerProfileModal
        player={inspectedPlayer}
        isCurrentUser={inspectedPlayer?.id === user.id}
        onClose={() => setInspectedPlayer(null)}
        onLogout={handleLogout}
      />
    </div>
  );
}
