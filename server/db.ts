import crypto from 'node:crypto';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AdminPlayerRow,
  AvatarIcon,
  PlayerProfile,
  PlayerStatus,
  SystemEventItem,
} from '../src/types.ts';

const DB_PATH = path.resolve(process.cwd(), 'guess_clash.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    phone TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    username TEXT UNIQUE NOT NULL,
    avatar TEXT NOT NULL DEFAULT 'smart_toy',
    age INTEGER,
    city TEXT,
    games INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    highest_score INTEGER NOT NULL DEFAULT 0,
    coins INTEGER NOT NULL DEFAULT 500,
    status TEXT NOT NULL DEFAULT 'Offline',
    joined_at TEXT NOT NULL,
    last_active_at TEXT NOT NULL,
    profile_completed INTEGER NOT NULL DEFAULT 0,
    is_seeded INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS otp_codes (
    phone TEXT PRIMARY KEY,
    code_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS system_events (
    id TEXT PRIMARY KEY,
    icon TEXT NOT NULL,
    tone TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) {
    return digits;
  }
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  return `+${digits}`;
}

export function formatPhoneDisplay(phone: string): string {
  const clean = phone.replace(/[^\d+]/g, '');
  if (clean.startsWith('+91') && clean.length === 13) {
    return `+91 ${clean.slice(3, 8)} ${clean.slice(8)}`;
  }
  if (clean.startsWith('+1') && clean.length === 12) {
    return `+1 ${clean.slice(2, 5)} ${clean.slice(5, 8)} ${clean.slice(8)}`;
  }
  return phone;
}

export function maskPhone(phone: string): string {
  const formatted = formatPhoneDisplay(phone);
  const clean = formatted.replace(/[^\d+]/g, '');
  if (clean.startsWith('+91') && clean.length === 13) {
    return `+91 ${clean.slice(3, 5)}••• ••${clean.slice(10)}`;
  }
  if (clean.length > 6) {
    const prefix = clean.slice(0, 4);
    const suffix = clean.slice(-3);
    return `${prefix} ••• ••${suffix}`;
  }
  return '••• •••';
}

function hashOtp(phone: string, code: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(`${phone}:${code}`).digest('hex');
}

function seedInitialData(): void {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (countRow.cnt === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (
        id, phone, name, username, avatar, age, city,
        games, wins, losses, highest_score, coins, status,
        joined_at, last_active_at, profile_completed, is_seeded
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
    `);

    const now = Date.now();
    const seededPlayers = [
      {
        id: 'u_priya',
        phone: '+919820411412',
        name: 'Priya Sharma',
        username: 'priya_spark',
        avatar: 'local_fire_department',
        age: 25,
        city: 'Mumbai',
        games: 46,
        wins: 34,
        losses: 12,
        highestScore: 1480,
        coins: 6840,
        status: 'In Lobby',
        joinedAt: '2026-10-14T10:00:00.000Z',
        lastActiveAt: new Date(now - 5_000).toISOString(),
      },
      {
        id: 'u_rahul',
        phone: '+919711255890',
        name: 'Rahul Verma',
        username: 'rahul_v',
        avatar: 'rocket_launch',
        age: 27,
        city: 'Delhi',
        games: 31,
        wins: 19,
        losses: 12,
        highestScore: 1210,
        coins: 4120,
        status: 'In Match',
        joinedAt: '2026-11-02T10:00:00.000Z',
        lastActiveAt: new Date(now - 60_000).toISOString(),
      },
      {
        id: 'u_zara',
        phone: '+919945088203',
        name: 'Zara Khan',
        username: 'zara_lex',
        avatar: 'psychology',
        age: 24,
        city: 'Bengaluru',
        games: 50,
        wins: 34,
        losses: 16,
        highestScore: 1540,
        coins: 7290,
        status: 'In Match',
        joinedAt: '2026-09-22T10:00:00.000Z',
        lastActiveAt: new Date(now - 10_000).toISOString(),
      },
      {
        id: 'u_kabir',
        phone: '+919845122309',
        name: 'Kabir Nair',
        username: 'kabir_99',
        avatar: 'swords',
        age: 22,
        city: 'Kochi',
        games: 23,
        wins: 12,
        losses: 11,
        highestScore: 980,
        coins: 2150,
        status: 'In Lobby',
        joinedAt: '2026-12-01T10:00:00.000Z',
        lastActiveAt: new Date(now - 35_000).toISOString(),
      },
      {
        id: 'u_neha',
        phone: '+919632104771',
        name: 'Neha Kulkarni',
        username: 'neha_k',
        avatar: 'smart_toy',
        age: 26,
        city: 'Pune',
        games: 14,
        wins: 8,
        losses: 6,
        highestScore: 890,
        coins: 1640,
        status: 'Offline',
        joinedAt: '2026-11-18T10:00:00.000Z',
        lastActiveAt: new Date(now - 2 * 3600_000).toISOString(),
      },
    ];

    for (const p of seededPlayers) {
      insertUser.run(
        p.id,
        p.phone,
        p.name,
        p.username,
        p.avatar,
        p.age,
        p.city,
        p.games,
        p.wins,
        p.losses,
        p.highestScore,
        p.coins,
        p.status,
        p.joinedAt,
        p.lastActiveAt
      );
    }
  }

  const eventRow = db.prepare('SELECT COUNT(*) as cnt FROM system_events').get() as { cnt: number };
  if (eventRow.cnt === 0) {
    const insertEvent = db.prepare(`
      INSERT INTO system_events (id, icon, tone, message, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    const now = Date.now();
    insertEvent.run('ev_1', 'emoji_events', 'primary', 'Priya won Match #12 (+420 pts)', new Date(now - 12_000).toISOString());
    insertEvent.run('ev_2', 'login', 'success', 'Rahul joined the lobby', new Date(now - 28_000).toISOString());
    insertEvent.run('ev_3', 'meeting_room', 'secondary', 'Zara opened Private Room #7492', new Date(now - 60_000).toISOString());
  }
}

seedInitialData();

interface DbUserRow {
  id: string;
  phone: string;
  name: string;
  username: string;
  avatar: string;
  age: number | null;
  city: string | null;
  games: number;
  wins: number;
  losses: number;
  highest_score: number;
  coins: number;
  status: string;
  joined_at: string;
  last_active_at: string;
  profile_completed: number;
  is_seeded: number;
}

function rowToProfile(row: DbUserRow): PlayerProfile {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    avatar: row.avatar as AvatarIcon,
    age: row.age,
    city: row.city,
    games: row.games,
    wins: row.wins,
    losses: row.losses,
    highestScore: row.highest_score,
    coins: row.coins,
    status: row.status as PlayerStatus,
    joinedAt: row.joined_at,
    lastActiveAt: row.last_active_at,
    profileCompleted: Boolean(row.profile_completed),
  };
}

export function createOtpForPhone(rawPhone: string): { phone: string; formattedPhone: string; code: string; expiresAt: number } {
  const phone = normalizePhone(rawPhone);
  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = hashOtp(phone, code);
  const expiresAt = Date.now() + 5 * 60 * 1000;

  db.prepare(`
    INSERT INTO otp_codes (phone, code_hash, expires_at, attempts)
    VALUES (?, ?, ?, 0)
    ON CONFLICT(phone) DO UPDATE SET
      code_hash = excluded.code_hash,
      expires_at = excluded.expires_at,
      attempts = 0
  `).run(phone, codeHash, expiresAt);

  console.log(`[Guess & Clash OTP] Phone: ${formatPhoneDisplay(phone)} | 6-Digit Code: ${code}`);
  return { phone, formattedPhone: formatPhoneDisplay(phone), code, expiresAt };
}

export function verifyOtpAndCreateSession(
  rawPhone: string,
  codeInput: string
): { ok: true; token: string; user: PlayerProfile; isNewUser: boolean } | { ok: false; error: string } {
  const phone = normalizePhone(rawPhone);
  const code = codeInput.trim();

  if (!/^\d{6}$/.test(code)) {
    return { ok: false, error: 'Please enter a valid 6-digit numeric OTP.' };
  }

  const otpRow = db.prepare('SELECT phone, code_hash, expires_at, attempts FROM otp_codes WHERE phone = ?').get(phone) as
    | { phone: string; code_hash: string; expires_at: number; attempts: number }
    | undefined;

  if (!otpRow) {
    return { ok: false, error: 'No active OTP found for this phone number. Request a new code.' };
  }
  if (Date.now() > otpRow.expires_at) {
    db.prepare('DELETE FROM otp_codes WHERE phone = ?').run(phone);
    return { ok: false, error: 'This OTP has expired. Please request a fresh 6-digit code.' };
  }
  if (otpRow.attempts >= 5) {
    return { ok: false, error: 'Too many invalid attempts. Please request a new OTP.' };
  }

  const expectedHash = hashOtp(phone, code);
  const match = crypto.timingSafeEqual(Buffer.from(otpRow.code_hash, 'hex'), Buffer.from(expectedHash, 'hex'));
  if (!match) {
    db.prepare('UPDATE otp_codes SET attempts = attempts + 1 WHERE phone = ?').run(phone);
    return { ok: false, error: 'Incorrect 6-digit OTP code.' };
  }

  db.prepare('DELETE FROM otp_codes WHERE phone = ?').run(phone);

  let userRow = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as DbUserRow | undefined;
  let isNewUser = false;
  const nowIso = new Date().toISOString();

  if (!userRow) {
    isNewUser = true;
    const id = `u_${crypto.randomUUID().slice(0, 8)}`;
    const suffix = phone.slice(-4);
    const defaultUsername = `player_${suffix}_${crypto.randomBytes(2).toString('hex')}`;
    db.prepare(`
      INSERT INTO users (
        id, phone, name, username, avatar, age, city,
        games, wins, losses, highest_score, coins, status,
        joined_at, last_active_at, profile_completed, is_seeded
      ) VALUES (?, ?, ?, ?, 'smart_toy', NULL, NULL, 0, 0, 0, 0, 2450, 'In Lobby', ?, ?, 0, 0)
    `).run(id, phone, 'New Challenger', defaultUsername, nowIso, nowIso);
    userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as DbUserRow;
  } else {
    db.prepare('UPDATE users SET status = ?, last_active_at = ? WHERE id = ?').run('In Lobby', nowIso, userRow.id);
    userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userRow.id) as unknown as DbUserRow;
  }

  const token = crypto.randomBytes(32).toString('hex');
  const sessionExpires = Date.now() + 7 * 24 * 60 * 60 * 1000;
  db.prepare('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
    token,
    userRow.id,
    sessionExpires,
    Date.now()
  );

  return {
    ok: true,
    token,
    user: rowToProfile(userRow),
    isNewUser: isNewUser || !userRow.profile_completed,
  };
}

export function getUserBySessionToken(token: string | undefined | null): PlayerProfile | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > ?`
    )
    .get(token, Date.now()) as DbUserRow | undefined;
  return row ? rowToProfile(row) : null;
}

export function deleteSession(token: string): void {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function updateUserProfile(
  userId: string,
  payload: {
    name: string;
    username: string;
    avatar: AvatarIcon;
    age: number | null;
    city: string | null;
  }
): { ok: true; user: PlayerProfile } | { ok: false; error: string } {
  const cleanName = payload.name.trim();
  const cleanUsername = payload.username.trim().toLowerCase().replace(/^@+/, '');

  if (cleanName.length < 2 || cleanName.length > 40) {
    return { ok: false, error: 'Full name must be between 2 and 40 characters.' };
  }
  if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
    return { ok: false, error: 'Username must be 3–24 characters using letters, numbers, or underscores.' };
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(cleanUsername, userId) as
    | { id: string }
    | undefined;
  if (existing) {
    return { ok: false, error: `Username @${cleanUsername} is already taken.` };
  }

  const nowIso = new Date().toISOString();
  db.prepare(`
    UPDATE users
    SET name = ?, username = ?, avatar = ?, age = ?, city = ?, status = 'In Lobby', last_active_at = ?, profile_completed = 1
    WHERE id = ?
  `).run(cleanName, cleanUsername, payload.avatar, payload.age, payload.city, nowIso, userId);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as DbUserRow | undefined;
  if (!updated) {
    return { ok: false, error: 'Player record not found.' };
  }
  return { ok: true, user: rowToProfile(updated) };
}

export function setUserStatus(userId: string, status: PlayerStatus): void {
  db.prepare('UPDATE users SET status = ?, last_active_at = ? WHERE id = ?').run(
    status,
    new Date().toISOString(),
    userId
  );
}

export function recordMatchOutcome(userId: string, score: number, won: boolean, coinsEarned: number): PlayerProfile | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as DbUserRow | undefined;
  if (!row) return null;

  const newGames = row.games + 1;
  const newWins = row.wins + (won ? 1 : 0);
  const newLosses = row.losses + (won ? 0 : 1);
  const newHighest = Math.max(row.highest_score, score);
  const newCoins = row.coins + coinsEarned;

  db.prepare(`
    UPDATE users
    SET games = ?, wins = ?, losses = ?, highest_score = ?, coins = ?, status = 'In Lobby', last_active_at = ?
    WHERE id = ?
  `).run(newGames, newWins, newLosses, newHighest, newCoins, new Date().toISOString(), userId);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as DbUserRow;
  return rowToProfile(updated);
}

export function getPlayerById(id: string): PlayerProfile | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUserRow | undefined;
  return row ? rowToProfile(row) : null;
}

export function getLobbyPlayers(): PlayerProfile[] {
  const rows = db
    .prepare(
      `SELECT * FROM users
       WHERE profile_completed = 1 AND status != 'Offline'
       ORDER BY is_seeded ASC, last_active_at DESC`
    )
    .all() as unknown as DbUserRow[];
  return rows.map(rowToProfile);
}

export function getAdminPlayers(revealPhones: boolean): AdminPlayerRow[] {
  const rows = db
    .prepare(
      `SELECT * FROM users
       ORDER BY is_seeded ASC, last_active_at DESC`
    )
    .all() as unknown as DbUserRow[];

  return rows.map((row) => ({
    ...rowToProfile(row),
    maskedPhone: maskPhone(row.phone),
    ...(revealPhones ? { phone: formatPhoneDisplay(row.phone) } : {}),
  }));
}

export function addSystemEvent(icon: string, tone: 'primary' | 'success' | 'secondary', message: string): SystemEventItem {
  const id = `ev_${crypto.randomUUID().slice(0, 8)}`;
  const createdAt = new Date().toISOString();
  db.prepare('INSERT INTO system_events (id, icon, tone, message, created_at) VALUES (?, ?, ?, ?, ?)').run(
    id,
    icon,
    tone,
    message,
    createdAt
  );
  return { id, icon, tone, message, createdAt };
}

export function getRecentSystemEvents(limit = 6): SystemEventItem[] {
  const rows = db
    .prepare('SELECT id, icon, tone, message, created_at FROM system_events ORDER BY created_at DESC LIMIT ?')
    .all(limit) as unknown as { id: string; icon: string; tone: 'primary' | 'success' | 'secondary'; message: string; created_at: string }[];
  return rows.map((r) => ({
    id: r.id,
    icon: r.icon,
    tone: r.tone,
    message: r.message,
    createdAt: r.created_at,
  }));
}
