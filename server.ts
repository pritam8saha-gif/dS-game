import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import {
  addSystemEvent,
  createOtpForPhone,
  deleteSession,
  getAdminPlayers,
  getLobbyPlayers,
  getPlayerById,
  getRecentSystemEvents,
  getUserBySessionToken,
  recordMatchOutcome,
  setUserStatus,
  updateUserProfile,
  verifyOtpAndCreateSession,
} from './server/db.ts';
import { QUESTION_BANK, type ServerQuestion } from './server/questions.ts';
import {
  applyConnect4Move,
  applyTicTacToeMove,
  createConnect4State,
  createTicTacToeState,
  type Connect4State,
  type TicTacToeState,
} from './src/games/boardGamesEngine.ts';
import { createChessState, makeChessMove, type ChessState } from './src/games/chessEngine.ts';
import {
  createLudoState,
  LUDO_COLORS,
  moveLudoToken,
  rollLudoDice,
  type LudoState,
} from './src/games/ludoEngine.ts';
import type {
  LobbySnapshot,
  PlayerProfile,
  RoomGameType,
  RoomPhase,
  RoomPlayerState,
  RoomState,
} from './src/types.ts';

const PORT = Number(process.env.PORT || 3000);
const TOTAL_ROUNDS = 8;
const QUESTION_SECONDS = 15;
const REVEAL_SECONDS = 3;

interface ServerRoom {
  code: string;
  gameType: RoomGameType;
  isPrivate: boolean;
  hostId: string;
  phase: RoomPhase;
  round: number;
  timeLeft: number;
  questions: ServerQuestion[];
  players: Map<string, RoomPlayerState>;
  timer: NodeJS.Timeout | null;
  boardState: unknown;
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) {
      try {
        result[k] = decodeURIComponent(v);
      } catch {
        result[k] = v;
      }
    }
  }
  return result;
}

function extractToken(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies.gc_session || null;
}

function verifyMutationOrigin(req: express.Request, res: express.Response, next: express.NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    next();
    return;
  }
  const xrw = req.headers['x-requested-with'];
  if (xrw === 'GuessAndClash') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }
  if (!origin) {
    next();
    return;
  }
  res.status(403).json({ error: 'Cross-origin mutation rejected.' });
}

app.use('/api', verifyMutationOrigin);

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: false,
  },
});

// Track real connected sockets per user
const socketToUser = new Map<string, string>();
const userSockets = new Map<string, Set<string>>();
const rooms = new Map<string, ServerRoom>();

function pickMatchQuestions(): ServerQuestion[] {
  const first = QUESTION_BANK[0];
  const rest = QUESTION_BANK.slice(1).sort(() => Math.random() - 0.5);
  return [first, ...rest.slice(0, TOTAL_ROUNDS - 1)];
}

function getRoomClientState(room: ServerRoom): RoomState {
  const currentQ = room.round >= 1 && room.round <= room.questions.length ? room.questions[room.round - 1] : null;
  const showAnswer = room.phase === 'REVEAL' || room.phase === 'FINISHED';
  const sortedPlayers = Array.from(room.players.values()).sort((a, b) => b.score - a.score);
  const answeredCount = sortedPlayers.filter((p) => p.answeredRound).length;

  return {
    code: room.code,
    gameType: room.gameType,
    isPrivate: room.isPrivate,
    hostId: room.hostId,
    phase: room.phase,
    round: room.round,
    totalRounds: TOTAL_ROUNDS,
    timeLeft: room.timeLeft,
    question:
      room.gameType === 'trivia' && currentQ
        ? {
            id: currentQ.id,
            category: currentQ.category,
            prompt: currentQ.prompt,
            subtitle: currentQ.subtitle,
            options: currentQ.options,
          }
        : null,
    correctIndex: showAnswer && currentQ ? currentQ.correctIndex : null,
    explanation: showAnswer && currentQ ? currentQ.explanation : null,
    answeredCount,
    players: sortedPlayers,
    boardState: room.boardState,
  };
}

function buildLobbySnapshot(): LobbySnapshot {
  const players = getLobbyPlayers();
  const events = getRecentSystemEvents(8);
  const openRooms = Array.from(rooms.values())
    .filter((r) => !r.isPrivate && r.phase !== 'FINISHED')
    .map((r) => {
      const host = r.players.get(r.hostId);
      const maxPlayers = r.gameType === 'trivia' ? 8 : r.gameType === 'ludo' ? 4 : 2;
      return {
        code: r.code,
        gameType: r.gameType,
        hostName: host ? host.name : 'Arena Host',
        playerCount: r.players.size,
        maxPlayers,
        status: r.phase,
        isPrivate: r.isPrivate,
      };
    });

  const activeInRooms = Array.from(rooms.values())
    .filter((r) => r.phase !== 'FINISHED')
    .reduce((sum, r) => sum + r.players.size, 0);

  const inMatchCount = players.filter((p) => p.status === 'In Match').length;

  return {
    totalOnline: players.length + Math.max(0, userSockets.size > 0 ? 0 : 0),
    activeInMatches: Math.max(inMatchCount, activeInRooms),
    players,
    events,
    openRooms,
  };
}

function broadcastLobby(): void {
  io.emit('lobby:update', buildLobbySnapshot());
}

function broadcastRoom(room: ServerRoom): void {
  io.to(`room:${room.code}`).emit('room:state', getRoomClientState(room));
}

function clearRoomTimer(room: ServerRoom): void {
  if (room.timer) {
    clearInterval(room.timer);
    room.timer = null;
  }
}

function startRoomRound(room: ServerRoom, roundNum: number): void {
  clearRoomTimer(room);
  room.round = roundNum;
  room.phase = 'QUESTION';
  room.timeLeft = QUESTION_SECONDS;

  for (const p of room.players.values()) {
    p.answeredRound = false;
    p.lastDelta = 0;
    p.lastCorrect = null;
  }

  broadcastRoom(room);

  room.timer = setInterval(() => {
    if (room.phase === 'QUESTION') {
      room.timeLeft -= 1;
      if (room.timeLeft <= 0) {
        enterRevealPhase(room);
      } else {
        broadcastRoom(room);
      }
    } else if (room.phase === 'REVEAL') {
      room.timeLeft -= 1;
      if (room.timeLeft <= 0) {
        if (room.round >= TOTAL_ROUNDS) {
          finishMatch(room);
        } else {
          startRoomRound(room, room.round + 1);
        }
      } else {
        broadcastRoom(room);
      }
    }
  }, 1000);
}

function enterRevealPhase(room: ServerRoom): void {
  room.phase = 'REVEAL';
  room.timeLeft = REVEAL_SECONDS;
  broadcastRoom(room);
}

function finishMatch(room: ServerRoom): void {
  clearRoomTimer(room);
  room.phase = 'FINISHED';
  room.timeLeft = 0;

  const ranked = Array.from(room.players.values()).sort((a, b) => b.score - a.score);
  const topScore = ranked[0]?.score ?? 0;

  for (const p of ranked) {
    const won = p.score > 0 && p.score === topScore;
    const coinsEarned = Math.max(25, Math.round(p.score / 10)) + (won ? 100 : 0);
    const updatedUser = recordMatchOutcome(p.id, p.score, won, coinsEarned);
    if (updatedUser) {
      const sockIds = userSockets.get(p.id);
      if (sockIds) {
        for (const sid of sockIds) {
          io.to(sid).emit('user:updated', updatedUser);
        }
      }
    }
  }

  if (ranked[0]) {
    addSystemEvent(
      'emoji_events',
      'primary',
      `${ranked[0].name.split(' ')[0]} won Match #${room.code} (+${ranked[0].score} pts)`
    );
  }

  broadcastRoom(room);
  broadcastLobby();
}

function generateRoomCode(): string {
  for (let i = 0; i < 20; i++) {
    const code = String(crypto.randomInt(1000, 9999));
    if (!rooms.has(code)) return code;
  }
  return String(crypto.randomInt(1000, 9999));
}

function joinUserToRoom(socketId: string, user: PlayerProfile, room: ServerRoom): void {
  const socket = io.sockets.sockets.get(socketId);
  if (!socket) return;

  // Leave any prior rooms
  for (const existing of rooms.values()) {
    if (existing.code !== room.code && existing.players.has(user.id)) {
      leaveRoom(socketId, user.id, existing.code);
    }
  }

  socket.join(`room:${room.code}`);

  if (!room.players.has(user.id)) {
    room.players.set(user.id, {
      id: user.id,
      name: user.name,
      username: user.username,
      avatar: user.avatar,
      score: 0,
      answeredRound: false,
      lastDelta: 0,
      lastCorrect: null,
    });
  }

  setUserStatus(user.id, 'In Match');
  const updated = getPlayerById(user.id);
  if (updated) socket.emit('user:updated', updated);

  broadcastRoom(room);
  broadcastLobby();
}

function leaveRoom(socketId: string, userId: string, code: string): void {
  const room = rooms.get(code);
  const socket = io.sockets.sockets.get(socketId);
  if (socket) {
    socket.leave(`room:${code}`);
  }
  if (!room) return;

  room.players.delete(userId);
  setUserStatus(userId, 'In Lobby');
  const updated = getPlayerById(userId);
  if (updated && socket) socket.emit('user:updated', updated);

  if (room.players.size === 0) {
    clearRoomTimer(room);
    rooms.delete(code);
  } else {
    if (room.hostId === userId) {
      const nextHost = room.players.values().next().value;
      if (nextHost) room.hostId = nextHost.id;
    }
    broadcastRoom(room);
  }
  broadcastLobby();
}

// --- REST API Routes ---

app.post('/api/auth/request-otp', (req, res) => {
  const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
  const digitsOnly = rawPhone.replace(/\D/g, '');
  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    res.status(400).json({ error: 'Please enter a valid mobile number (7–15 digits).' });
    return;
  }

  const result = createOtpForPhone(rawPhone);
  const hasTwilio = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);

  res.json({
    ok: true,
    formattedPhone: result.formattedPhone,
    expiresAt: result.expiresAt,
    // Expose devOtp when live SMS provider is not configured so preview testers can verify seamlessly
    devOtp: hasTwilio ? undefined : result.code,
  });
});

app.post('/api/auth/verify-otp', (req, res) => {
  const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
  const code = typeof req.body?.code === 'string' ? req.body.code : '';

  const verification = verifyOtpAndCreateSession(rawPhone, code);
  if (!verification.ok) {
    res.status(400).json({ error: verification.error });
    return;
  }

  res.cookie('gc_session', verification.token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });

  if (!verification.isNewUser) {
    addSystemEvent('login', 'success', `${verification.user.name.split(' ')[0]} joined the lobby`);
    broadcastLobby();
  }

  res.json({
    ok: true,
    token: verification.token,
    user: verification.user,
    isNewUser: verification.isNewUser,
  });
});

app.get('/api/auth/me', (req, res) => {
  const token = extractToken(req);
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ user: null });
    return;
  }
  res.json({ user, token });
});

app.post('/api/auth/profile', (req, res) => {
  const token = extractToken(req);
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const name = typeof req.body?.name === 'string' ? req.body.name : '';
  const username = typeof req.body?.username === 'string' ? req.body.username : '';
  const allowedAvatars = ['smart_toy', 'rocket_launch', 'swords', 'psychology', 'local_fire_department'];
  const avatar = allowedAvatars.includes(req.body?.avatar) ? req.body.avatar : 'smart_toy';
  const ageVal = req.body?.age !== undefined && req.body?.age !== '' && req.body?.age !== null ? Number(req.body.age) : null;
  const age = ageVal !== null && Number.isFinite(ageVal) && ageVal >= 8 && ageVal <= 120 ? Math.round(ageVal) : null;
  const city = typeof req.body?.city === 'string' && req.body.city.trim() ? req.body.city.trim().slice(0, 48) : null;

  const updated = updateUserProfile(user.id, { name, username, avatar, age, city });
  if (!updated.ok) {
    res.status(409).json({ error: updated.error });
    return;
  }

  addSystemEvent('login', 'success', `${updated.user.name.split(' ')[0]} joined the lobby`);
  broadcastLobby();

  res.json({ ok: true, user: updated.user });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractToken(req);
  if (token) {
    const user = getUserBySessionToken(token);
    if (user) {
      setUserStatus(user.id, 'Offline');
      broadcastLobby();
    }
    deleteSession(token);
  }
  res.clearCookie('gc_session', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
  res.json({ ok: true });
});

app.get('/api/lobby', (req, res) => {
  const token = extractToken(req);
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  res.json(buildLobbySnapshot());
});

app.get('/api/admin/users', (req, res) => {
  const token = extractToken(req);
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const reveal = req.query.reveal === 'true';
  res.json({ players: getAdminPlayers(reveal) });
});

app.post('/api/matches/record', (req, res) => {
  const token = extractToken(req);
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const gameTitle = typeof req.body?.gameTitle === 'string' ? req.body.gameTitle.trim().slice(0, 48) : 'Arcade Match';
  const scoreVal = Number(req.body?.score ?? 0);
  const score = Number.isFinite(scoreVal) ? Math.max(0, Math.min(5000, Math.round(scoreVal))) : 0;
  const won = Boolean(req.body?.won);
  const coinsVal = Number(req.body?.coinsEarned ?? 0);
  const coinsEarned = Number.isFinite(coinsVal) ? Math.max(0, Math.min(500, Math.round(coinsVal))) : 0;

  const updated = recordMatchOutcome(user.id, score, won, coinsEarned);
  if (!updated) {
    res.status(404).json({ error: 'Player not found.' });
    return;
  }

  const firstName = updated.name.split(' ')[0];
  if (won) {
    addSystemEvent('emoji_events', 'primary', `${firstName} won ${gameTitle} (+${coinsEarned} coins)`);
  } else {
    addSystemEvent('swords', 'secondary', `${firstName} played ${gameTitle} (+${coinsEarned} coins)`);
  }

  const sockIds = userSockets.get(updated.id);
  if (sockIds) {
    for (const sid of sockIds) {
      io.to(sid).emit('user:updated', updated);
    }
  }
  broadcastLobby();
  res.json({ ok: true, user: updated });
});

// --- Socket.IO Real-Time Handlers ---

io.use((socket, next) => {
  const authToken = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : null;
  const cookies = parseCookies(socket.handshake.headers.cookie);
  const token = authToken || cookies.gc_session || null;
  const user = getUserBySessionToken(token);
  if (!user) {
    next(new Error('Unauthorized socket connection'));
    return;
  }
  socket.data.userId = user.id;
  next();
});

io.on('connection', (socket) => {
  const userId = socket.data.userId as string;
  socketToUser.set(socket.id, userId);

  if (!userSockets.has(userId)) {
    userSockets.set(userId, new Set());
  }
  userSockets.get(userId)!.add(socket.id);

  const user = getPlayerById(userId);
  if (user && user.profileCompleted) {
    setUserStatus(userId, 'In Lobby');
  }

  socket.emit('lobby:update', buildLobbySnapshot());
  broadcastLobby();

  const createInitialBoardState = (gameType: RoomGameType, playerCount: number): unknown => {
    if (gameType === 'chess') return createChessState();
    if (gameType === 'ludo') return createLudoState(LUDO_COLORS.slice(0, Math.max(2, Math.min(4, playerCount))));
    if (gameType === 'connect4') return createConnect4State();
    if (gameType === 'tictactoe') return createTicTacToeState();
    return null;
  };

  const parseGameType = (raw: unknown): RoomGameType => {
    if (raw === 'chess' || raw === 'ludo' || raw === 'connect4' || raw === 'tictactoe' || raw === 'trivia') {
      return raw;
    }
    return 'trivia';
  };

  socket.on('lobby:quick_join', (payload?: unknown) => {
    const currentUser = getPlayerById(userId);
    if (!currentUser) return;
    const gameType =
      payload && typeof payload === 'object' ? parseGameType((payload as { gameType?: unknown }).gameType) : 'trivia';
    const maxPlayers = gameType === 'trivia' ? 8 : gameType === 'ludo' ? 4 : 2;

    let targetRoom: ServerRoom | undefined;
    for (const room of rooms.values()) {
      if (
        !room.isPrivate &&
        room.gameType === gameType &&
        (room.phase === 'WAITING' || (gameType === 'trivia' && room.phase === 'QUESTION' && room.round <= 2)) &&
        room.players.size < maxPlayers
      ) {
        targetRoom = room;
        break;
      }
    }

    if (!targetRoom) {
      const code = gameType === 'trivia' && !rooms.has('7492') ? '7492' : generateRoomCode();
      targetRoom = {
        code,
        gameType,
        isPrivate: false,
        hostId: currentUser.id,
        phase: 'WAITING',
        round: 0,
        timeLeft: 0,
        questions: pickMatchQuestions(),
        players: new Map(),
        timer: null,
        boardState: createInitialBoardState(gameType, 2),
      };
      rooms.set(code, targetRoom);
      addSystemEvent('bolt', 'primary', `${currentUser.name.split(' ')[0]} opened ${gameType.toUpperCase()} Room #${code}`);
    }

    joinUserToRoom(socket.id, currentUser, targetRoom);
    if (targetRoom.gameType === 'trivia' && targetRoom.phase === 'WAITING') {
      startRoomRound(targetRoom, 1);
    }
    socket.emit('room:joined', getRoomClientState(targetRoom));
  });

  socket.on('lobby:create_private', (payload?: unknown) => {
    const currentUser = getPlayerById(userId);
    if (!currentUser) return;
    const gameType =
      payload && typeof payload === 'object' ? parseGameType((payload as { gameType?: unknown }).gameType) : 'trivia';

    const code = generateRoomCode();
    const room: ServerRoom = {
      code,
      gameType,
      isPrivate: true,
      hostId: currentUser.id,
      phase: 'WAITING',
      round: 0,
      timeLeft: 0,
      questions: pickMatchQuestions(),
      players: new Map(),
      timer: null,
      boardState: createInitialBoardState(gameType, 2),
    };
    rooms.set(code, room);
    addSystemEvent('meeting_room', 'secondary', `${currentUser.name.split(' ')[0]} opened Private ${gameType.toUpperCase()} Room #${code}`);
    joinUserToRoom(socket.id, currentUser, room);
    socket.emit('room:joined', getRoomClientState(room));
  });

  socket.on('lobby:join_code', (rawCode: unknown) => {
    const currentUser = getPlayerById(userId);
    if (!currentUser) return;

    const code = typeof rawCode === 'string' ? rawCode.trim().replace(/^#/, '') : '';
    if (!/^\d{4}$/.test(code)) {
      socket.emit('room:error', { message: 'Enter a valid 4-digit room code (e.g. 7492).' });
      return;
    }

    const room = rooms.get(code);
    if (!room) {
      socket.emit('room:error', { message: `Room #${code} was not found or has ended.` });
      return;
    }
    if (room.phase === 'FINISHED') {
      socket.emit('room:error', { message: `Match in Room #${code} has already finished.` });
      return;
    }
    const maxPlayers = room.gameType === 'trivia' ? 8 : room.gameType === 'ludo' ? 4 : 2;
    if (!room.players.has(currentUser.id) && room.players.size >= maxPlayers) {
      socket.emit('room:error', { message: `Room #${code} is already full (${maxPlayers}/${maxPlayers}).` });
      return;
    }

    joinUserToRoom(socket.id, currentUser, room);
    socket.emit('room:joined', getRoomClientState(room));
  });

  socket.on('room:start', (rawCode: unknown) => {
    const code = typeof rawCode === 'string' ? rawCode.trim() : '';
    const room = rooms.get(code);
    if (!room) return;
    if (room.hostId !== userId) {
      socket.emit('room:error', { message: 'Only the room host can start the match.' });
      return;
    }
    if (room.phase === 'WAITING') {
      if (room.gameType === 'trivia') {
        startRoomRound(room, 1);
      } else {
        if (room.players.size < 2) {
          socket.emit('room:error', { message: 'Need at least 2 players to start a live multiplayer board match.' });
          return;
        }
        room.boardState = createInitialBoardState(room.gameType, room.players.size);
        room.phase = 'PLAYING';
        broadcastRoom(room);
      }
    }
  });

  socket.on('room:answer', (payload: unknown) => {
    if (!payload || typeof payload !== 'object') return;
    const { code, optionIndex } = payload as { code?: unknown; optionIndex?: unknown };
    if (typeof code !== 'string' || typeof optionIndex !== 'number') return;
    if (optionIndex < 0 || optionIndex > 3) return;

    const room = rooms.get(code);
    if (!room || room.gameType !== 'trivia' || room.phase !== 'QUESTION') return;

    const player = room.players.get(userId);
    if (!player || player.answeredRound) return;

    const currentQ = room.questions[room.round - 1];
    if (!currentQ) return;

    const isCorrect = optionIndex === currentQ.correctIndex;
    const speedBonus = isCorrect ? Math.round((Math.max(0, room.timeLeft) / QUESTION_SECONDS) * 150) : 0;
    const delta = isCorrect ? 100 + speedBonus : 0;

    player.answeredRound = true;
    player.lastCorrect = isCorrect;
    player.lastDelta = delta;
    player.score += delta;

    broadcastRoom(room);

    const allAnswered = Array.from(room.players.values()).every((p) => p.answeredRound);
    if (allAnswered) {
      enterRevealPhase(room);
    }
  });

  socket.on('game:action', (payload: unknown) => {
    if (!payload || typeof payload !== 'object') return;
    const { code, action } = payload as { code?: unknown; action?: Record<string, unknown> };
    if (typeof code !== 'string' || !action || typeof action !== 'object') return;

    const room = rooms.get(code);
    if (!room || room.phase !== 'PLAYING') return;

    const playerList = Array.from(room.players.values());
    const playerIdx = playerList.findIndex((p) => p.id === userId);
    if (playerIdx === -1) return;

    const awardBoardMatchWinner = (winnerIdx: number | 'DRAW', label: string) => {
      room.phase = 'FINISHED';
      playerList.forEach((p, idx) => {
        const won = winnerIdx !== 'DRAW' && idx === winnerIdx;
        const pts = won ? 300 : winnerIdx === 'DRAW' ? 120 : 60;
        const coins = won ? 180 : winnerIdx === 'DRAW' ? 75 : 35;
        p.score += pts;
        const updated = recordMatchOutcome(p.id, p.score, won, coins);
        if (updated) {
          const sockIds = userSockets.get(p.id);
          if (sockIds) {
            for (const sid of sockIds) io.to(sid).emit('user:updated', updated);
          }
        }
      });
      if (winnerIdx !== 'DRAW' && playerList[winnerIdx]) {
        addSystemEvent('emoji_events', 'primary', `${playerList[winnerIdx].name.split(' ')[0]} won ${label} in Room #${room.code}`);
      } else {
        addSystemEvent('swords', 'secondary', `${label} in Room #${room.code} ended in a draw`);
      }
      broadcastLobby();
    };

    if (room.gameType === 'chess') {
      const state = room.boardState as ChessState;
      const expectedIdx = state.turn === 'w' ? 0 : 1;
      if (playerIdx !== expectedIdx) return;
      const from = action.from as [number, number] | undefined;
      const to = action.to as [number, number] | undefined;
      if (!Array.isArray(from) || !Array.isArray(to)) return;
      const next = makeChessMove(state, from, to);
      if (!next) return;
      room.boardState = next;
      if (next.winner) {
        awardBoardMatchWinner(next.winner === 'DRAW' ? 'DRAW' : next.winner === 'w' ? 0 : 1, 'Chess Clash');
      }
      broadcastRoom(room);
    } else if (room.gameType === 'ludo') {
      const state = room.boardState as LudoState;
      if (playerIdx !== state.turnIndex) return;
      if (action.type === 'roll') {
        room.boardState = rollLudoDice(state);
        broadcastRoom(room);
      } else if (action.type === 'move' && typeof action.tokenIndex === 'number') {
        const next = moveLudoToken(state, action.tokenIndex);
        if (!next) return;
        room.boardState = next;
        if (next.winner) {
          const wIdx = next.activeColors.indexOf(next.winner);
          awardBoardMatchWinner(wIdx >= 0 ? wIdx : 0, 'Ludo Arena');
        }
        broadcastRoom(room);
      }
    } else if (room.gameType === 'connect4') {
      const state = room.boardState as Connect4State;
      const expectedIdx = state.turn === 1 ? 0 : 1;
      if (playerIdx !== expectedIdx || typeof action.col !== 'number') return;
      const next = applyConnect4Move(state, action.col);
      if (!next) return;
      room.boardState = next;
      if (next.winner !== 0) {
        awardBoardMatchWinner(next.winner === 'DRAW' ? 'DRAW' : next.winner === 1 ? 0 : 1, 'Connect 4 Clash');
      }
      broadcastRoom(room);
    } else if (room.gameType === 'tictactoe') {
      const state = room.boardState as TicTacToeState;
      const expectedIdx = state.turn === 'X' ? 0 : 1;
      if (playerIdx !== expectedIdx || typeof action.index !== 'number') return;
      const next = applyTicTacToeMove(state, action.index);
      if (!next) return;
      room.boardState = next;
      if (next.winner) {
        awardBoardMatchWinner(next.winner === 'DRAW' ? 'DRAW' : next.winner === 'X' ? 0 : 1, 'Tic-Tac-Toe Blitz');
      }
      broadcastRoom(room);
    }
  });

  socket.on('room:play_again', (rawCode: unknown) => {
    const code = typeof rawCode === 'string' ? rawCode.trim() : '';
    const room = rooms.get(code);
    if (!room) return;

    room.questions = pickMatchQuestions();
    for (const p of room.players.values()) {
      p.score = 0;
      p.answeredRound = false;
      p.lastDelta = 0;
      p.lastCorrect = null;
      setUserStatus(p.id, 'In Match');
    }
    if (room.gameType === 'trivia') {
      startRoomRound(room, 1);
    } else {
      room.boardState = createInitialBoardState(room.gameType, room.players.size);
      room.phase = 'PLAYING';
      broadcastRoom(room);
    }
    broadcastLobby();
  });

  socket.on('room:leave', (rawCode: unknown) => {
    const code = typeof rawCode === 'string' ? rawCode.trim() : '';
    leaveRoom(socket.id, userId, code);
  });

  socket.on('disconnect', () => {
    socketToUser.delete(socket.id);
    const set = userSockets.get(userId);
    if (set) {
      set.delete(socket.id);
      if (set.size === 0) {
        userSockets.delete(userId);
        for (const room of rooms.values()) {
          if (room.players.has(userId)) {
            leaveRoom(socket.id, userId, room.code);
          }
        }
        const currentUser = getPlayerById(userId);
        if (currentUser && !currentUser.profileCompleted) {
          setUserStatus(userId, 'Offline');
        }
        broadcastLobby();
      }
    }
  });
});

// --- Vite Dev Middleware or Static Production Build ---

async function bootstrap(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Guess & Clash server running at http://localhost:${PORT}`);
  });
}

bootstrap();
