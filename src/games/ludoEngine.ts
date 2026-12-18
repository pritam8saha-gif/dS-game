// Pure TypeScript 4-Player Ludo Engine with authentic 15x15 coordinate geometry

export type LudoColor = 'red' | 'green' | 'yellow' | 'blue';

export const LUDO_COLORS: LudoColor[] = ['red', 'green', 'yellow', 'blue'];

// 52-square clockwise outer track [row, col] on a 15x15 grid
export const LUDO_OUTER_TRACK: [number, number][] = [
  // Red start (0) moving right along row 6
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  // Top arm col 6 moving up
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  // Top turn
  [0, 7],
  // Top arm col 8 moving down (Green start at index 13 = [1, 8])
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  // Right arm row 6 moving right
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  // Right turn
  [7, 14],
  // Right arm row 8 moving left (Yellow start at index 26 = [8, 13])
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  // Bottom arm col 8 moving down
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  // Bottom turn
  [14, 7],
  // Bottom arm col 6 moving up (Blue start at index 39 = [13, 6])
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  // Left arm row 8 moving left
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  // Left turn
  [7, 0], [6, 0],
];

export const START_TRACK_INDEX: Record<LudoColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

// Home stretch squares (relative progress 51..55)
export const HOME_STRETCH_COORDS: Record<LudoColor, [number, number][]> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

// Yard base coordinates for 4 tokens of each color (progress = -1)
export const YARD_COORDS: Record<LudoColor, [number, number][]> = {
  red: [[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]],
  green: [[1.5, 10.5], [1.5, 12.5], [3.5, 10.5], [3.5, 12.5]],
  yellow: [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]],
  blue: [[10.5, 1.5], [10.5, 3.5], [12.5, 1.5], [12.5, 3.5]],
};

// Safe indices on the 52-square outer track (start squares + star squares)
export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);

export interface LudoState {
  activeColors: LudoColor[]; // e.g., all 4 in solo/bot or 2..4 in multiplayer
  turnIndex: number; // index into activeColors
  dice: number | null;
  phase: 'ROLL' | 'MOVE' | 'FINISHED';
  tokens: Record<LudoColor, [number, number, number, number]>; // -1 = yard, 0..50 = outer track, 51..55 = home stretch, 56 = home
  consecutiveSixes: number;
  lastAction: string;
  winner: LudoColor | null;
}

export function createLudoState(activeColors: LudoColor[] = ['red', 'green', 'yellow', 'blue']): LudoState {
  return {
    activeColors,
    turnIndex: 0,
    dice: null,
    phase: 'ROLL',
    tokens: {
      red: [-1, -1, -1, -1],
      green: [-1, -1, -1, -1],
      yellow: [-1, -1, -1, -1],
      blue: [-1, -1, -1, -1],
    },
    consecutiveSixes: 0,
    lastAction: `${activeColors[0].toUpperCase()} starts — roll the dice!`,
    winner: null,
  };
}

export function getOuterTrackIndex(color: LudoColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (START_TRACK_INDEX[color] + progress) % 52;
}

export function getTokenBoardCoord(color: LudoColor, tokenIdx: number, progress: number): [number, number] {
  if (progress < 0) return YARD_COORDS[color][tokenIdx];
  if (progress <= 50) {
    const idx = getOuterTrackIndex(color, progress)!;
    return LUDO_OUTER_TRACK[idx];
  }
  if (progress <= 55) {
    return HOME_STRETCH_COORDS[color][progress - 51];
  }
  // Center home trophy area
  const offsets: Record<LudoColor, [number, number]> = {
    red: [7, 6.2],
    green: [6.2, 7],
    yellow: [7, 7.8],
    blue: [7.8, 7],
  };
  return offsets[color];
}

export function getMovableTokenIndices(state: LudoState, color: LudoColor, dice: number): number[] {
  const list: number[] = [];
  const arr = state.tokens[color];
  for (let i = 0; i < 4; i++) {
    const p = arr[i];
    if (p === 56) continue;
    if (p === -1) {
      if (dice === 6) list.push(i);
    } else if (p + dice <= 56) {
      list.push(i);
    }
  }
  return list;
}

export function rollLudoDice(state: LudoState, forcedRoll?: number): LudoState {
  if (state.phase !== 'ROLL' || state.winner) return state;
  const color = state.activeColors[state.turnIndex];
  const roll = forcedRoll ?? (Math.floor(Math.random() * 6) + 1);
  const sixCount = roll === 6 ? state.consecutiveSixes + 1 : 0;

  if (sixCount >= 3) {
    const nextTurn = (state.turnIndex + 1) % state.activeColors.length;
    return {
      ...state,
      dice: roll,
      turnIndex: nextTurn,
      phase: 'ROLL',
      consecutiveSixes: 0,
      lastAction: `${color.toUpperCase()} rolled three 6s! Turn passes to ${state.activeColors[nextTurn].toUpperCase()}.`,
    };
  }

  const movable = getMovableTokenIndices(state, color, roll);
  if (movable.length === 0) {
    const nextTurn = (state.turnIndex + 1) % state.activeColors.length;
    return {
      ...state,
      dice: roll,
      turnIndex: nextTurn,
      phase: 'ROLL',
      consecutiveSixes: 0,
      lastAction: `${color.toUpperCase()} rolled ${roll} — no legal moves.`,
    };
  }

  return {
    ...state,
    dice: roll,
    phase: 'MOVE',
    consecutiveSixes: sixCount,
    lastAction: `${color.toUpperCase()} rolled ${roll}! Pick a highlighted token.`,
  };
}

export function moveLudoToken(state: LudoState, tokenIdx: number): LudoState | null {
  if (state.phase !== 'MOVE' || state.dice === null || state.winner) return null;
  const color = state.activeColors[state.turnIndex];
  const movable = getMovableTokenIndices(state, color, state.dice);
  if (!movable.includes(tokenIdx)) return null;

  const nextTokens: Record<LudoColor, [number, number, number, number]> = {
    red: [...state.tokens.red] as [number, number, number, number],
    green: [...state.tokens.green] as [number, number, number, number],
    yellow: [...state.tokens.yellow] as [number, number, number, number],
    blue: [...state.tokens.blue] as [number, number, number, number],
  };

  const prevPos = nextTokens[color][tokenIdx];
  const nextPos = prevPos === -1 ? 0 : prevPos + state.dice;
  nextTokens[color][tokenIdx] = nextPos;

  let capturedText = '';
  let bonusTurn = state.dice === 6 || nextPos === 56;

  // Check capture on non-safe outer track squares
  if (nextPos >= 0 && nextPos <= 50) {
    const trackIdx = getOuterTrackIndex(color, nextPos)!;
    if (!SAFE_TRACK_INDICES.has(trackIdx)) {
      for (const oppColor of state.activeColors) {
        if (oppColor === color) continue;
        for (let j = 0; j < 4; j++) {
          const oppPos = nextTokens[oppColor][j];
          if (oppPos >= 0 && oppPos <= 50 && getOuterTrackIndex(oppColor, oppPos) === trackIdx) {
            nextTokens[oppColor][j] = -1;
            bonusTurn = true;
            capturedText = ` & captured ${oppColor.toUpperCase()}!`;
          }
        }
      }
    }
  }

  // Check win (all 4 tokens at 56)
  const won = nextTokens[color].every((p) => p === 56);
  if (won) {
    return {
      ...state,
      tokens: nextTokens,
      phase: 'FINISHED',
      winner: color,
      lastAction: `${color.toUpperCase()} brought all 4 tokens home and won!`,
    };
  }

  const nextTurnIndex = bonusTurn ? state.turnIndex : (state.turnIndex + 1) % state.activeColors.length;
  const actionVerb =
    prevPos === -1
      ? `deployed Token #${tokenIdx + 1}`
      : nextPos === 56
        ? `finished Token #${tokenIdx + 1}!`
        : `moved Token #${tokenIdx + 1}${capturedText}`;

  return {
    ...state,
    tokens: nextTokens,
    dice: bonusTurn ? state.dice : null,
    turnIndex: nextTurnIndex,
    phase: 'ROLL',
    consecutiveSixes: bonusTurn && state.dice === 6 ? state.consecutiveSixes : 0,
    lastAction: `${color.toUpperCase()} ${actionVerb}${bonusTurn ? ' (Bonus roll!)' : ''}`,
  };
}

export function chooseLudoBotToken(state: LudoState): number {
  const color = state.activeColors[state.turnIndex];
  const dice = state.dice ?? 1;
  const movable = getMovableTokenIndices(state, color, dice);
  if (movable.length <= 1) return movable[0] ?? 0;

  let bestIdx = movable[0];
  let bestScore = -Infinity;

  for (const idx of movable) {
    const p = state.tokens[color][idx];
    const nextPos = p === -1 ? 0 : p + dice;
    let score = nextPos;

    if (p === -1) score += 80; // Deploying from yard is strong
    if (nextPos === 56) score += 150; // Reaching home
    if (nextPos > 50 && nextPos < 56) score += 60; // Safe home stretch

    if (nextPos >= 0 && nextPos <= 50) {
      const trackIdx = getOuterTrackIndex(color, nextPos)!;
      if (SAFE_TRACK_INDICES.has(trackIdx)) score += 35;
      else {
        // Check if this captures an opponent!
        for (const oppColor of state.activeColors) {
          if (oppColor === color) continue;
          for (let j = 0; j < 4; j++) {
            const oppPos = state.tokens[oppColor][j];
            if (oppPos >= 0 && oppPos <= 50 && getOuterTrackIndex(oppColor, oppPos) === trackIdx) {
              score += 120;
            }
          }
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }

  return bestIdx;
}
