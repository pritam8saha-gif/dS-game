import type { GameId, RoomGameType } from '../types.ts';

export interface GameCatalogItem {
  id: GameId;
  title: string;
  tagline: string;
  icon: string;
  modeLabel: string;
  supportsSolo: boolean;
  roomType: RoomGameType | null;
}

export const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: 'ludo',
    title: 'Ludo Arena',
    tagline: '4-player board race with safe stars, captures, and bonus 6 rolls.',
    icon: 'casino',
    modeLabel: '4P / vs Bots',
    supportsSolo: true,
    roomType: 'ludo',
  },
  {
    id: 'chess',
    title: 'Chess Clash',
    tagline: 'Full 8×8 rules with castling, en passant, notation, and AI bot.',
    icon: 'chess_knight',
    modeLabel: '2P / vs Bot',
    supportsSolo: true,
    roomType: 'chess',
  },
  {
    id: 'trivia',
    title: 'Trivia & Word Battle',
    tagline: '8-round 15s timed trivia and vocabulary speed clash.',
    icon: 'bolt',
    modeLabel: 'Live 8-Round',
    supportsSolo: false,
    roomType: 'trivia',
  },
  {
    id: 'connect4',
    title: 'Connect 4 Clash',
    tagline: 'Drop discs into the 7×6 grid and line up four before your rival.',
    icon: 'grid_on',
    modeLabel: '2P / vs Bot',
    supportsSolo: true,
    roomType: 'connect4',
  },
  {
    id: 'tictactoe',
    title: 'Tic-Tac-Toe Blitz',
    tagline: 'Fast 3×3 tactical rounds with instant score tallying.',
    icon: 'close',
    modeLabel: '2P / vs Bot',
    supportsSolo: true,
    roomType: 'tictactoe',
  },
  {
    id: 'memory',
    title: 'Memory Flip Duel',
    tagline: 'Match all 8 symbol pairs in minimum moves and seconds.',
    icon: 'style',
    modeLabel: 'Solo Blitz',
    supportsSolo: true,
    roomType: null,
  },
  {
    id: 'scramble',
    title: 'Word Scramble Sprint',
    tagline: '60-second anagram rush with tap tiles and streak multipliers.',
    icon: 'spellcheck',
    modeLabel: '60s Solo',
    supportsSolo: true,
    roomType: null,
  },
];
