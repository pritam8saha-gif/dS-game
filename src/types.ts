export type AvatarIcon =
  | 'smart_toy'
  | 'rocket_launch'
  | 'swords'
  | 'psychology'
  | 'local_fire_department';

export type PlayerStatus = 'In Lobby' | 'In Match' | 'Offline';

export type GameId =
  | 'trivia'
  | 'chess'
  | 'ludo'
  | 'connect4'
  | 'tictactoe'
  | 'memory'
  | 'scramble';

export type RoomGameType = 'trivia' | 'chess' | 'ludo' | 'connect4' | 'tictactoe';

export interface PlayerProfile {
  id: string;
  name: string;
  username: string;
  avatar: AvatarIcon;
  age: number | null;
  city: string | null;
  games: number;
  wins: number;
  losses: number;
  highestScore: number;
  coins: number;
  status: PlayerStatus;
  joinedAt: string;
  lastActiveAt: string;
  profileCompleted: boolean;
}

export interface AdminPlayerRow extends PlayerProfile {
  maskedPhone: string;
  phone?: string;
}

export interface SystemEventItem {
  id: string;
  icon: string;
  tone: 'primary' | 'success' | 'secondary';
  message: string;
  createdAt: string;
}

export interface OpenRoomSummary {
  code: string;
  gameType: RoomGameType;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  status: string;
  isPrivate: boolean;
}

export interface LobbySnapshot {
  totalOnline: number;
  activeInMatches: number;
  players: PlayerProfile[];
  events: SystemEventItem[];
  openRooms: OpenRoomSummary[];
}

export interface QuestionClient {
  id: string;
  category: string;
  prompt: string;
  subtitle: string;
  options: [string, string, string, string];
}

export interface RoomPlayerState {
  id: string;
  name: string;
  username: string;
  avatar: AvatarIcon;
  score: number;
  answeredRound: boolean;
  lastDelta: number;
  lastCorrect: boolean | null;
}

export type RoomPhase = 'WAITING' | 'QUESTION' | 'REVEAL' | 'PLAYING' | 'FINISHED';

export interface RoomState {
  code: string;
  gameType: RoomGameType;
  isPrivate: boolean;
  hostId: string;
  phase: RoomPhase;
  round: number;
  totalRounds: number;
  timeLeft: number;
  question: QuestionClient | null;
  correctIndex: number | null;
  explanation: string | null;
  answeredCount: number;
  players: RoomPlayerState[];
  boardState?: unknown;
}
