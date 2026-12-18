// Shared pure engines for Connect 4 and Tic-Tac-Toe + Word Scramble & Memory decks

export type Mark = 'X' | 'O' | null;

export interface TicTacToeState {
  board: Mark[]; // 9 cells
  turn: 'X' | 'O';
  winner: 'X' | 'O' | 'DRAW' | null;
  winLine: number[] | null;
}

const TTT_LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createTicTacToeState(): TicTacToeState {
  return {
    board: Array(9).fill(null),
    turn: 'X',
    winner: null,
    winLine: null,
  };
}

export function checkTicTacToeWinner(board: Mark[]): { winner: 'X' | 'O' | 'DRAW' | null; winLine: number[] | null } {
  for (const line of TTT_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], winLine: line };
    }
  }
  if (board.every((c) => c !== null)) {
    return { winner: 'DRAW', winLine: null };
  }
  return { winner: null, winLine: null };
}

export function applyTicTacToeMove(state: TicTacToeState, index: number): TicTacToeState | null {
  if (state.winner || index < 0 || index > 8 || state.board[index] !== null) return null;
  const nextBoard = [...state.board];
  nextBoard[index] = state.turn;
  const { winner, winLine } = checkTicTacToeWinner(nextBoard);
  return {
    board: nextBoard,
    turn: state.turn === 'X' ? 'O' : 'X',
    winner,
    winLine,
  };
}

export function chooseTicTacToeBotMove(state: TicTacToeState, botMark: 'X' | 'O'): number {
  const humanMark = botMark === 'X' ? 'O' : 'X';
  const empty = state.board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (empty.length === 0) return -1;

  // 1. Win if possible
  for (const idx of empty) {
    const copy = [...state.board];
    copy[idx] = botMark;
    if (checkTicTacToeWinner(copy).winner === botMark) return idx;
  }
  // 2. Block human win
  for (const idx of empty) {
    const copy = [...state.board];
    copy[idx] = humanMark;
    if (checkTicTacToeWinner(copy).winner === humanMark) return idx;
  }
  // 3. Center, then corners, then edges
  if (state.board[4] === null) return 4;
  const corners = [0, 2, 6, 8].filter((i) => state.board[i] === null);
  if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
  return empty[Math.floor(Math.random() * empty.length)];
}

// --- Connect 4 (6 rows x 7 cols) ---
export type C4Cell = 0 | 1 | 2; // 0 empty, 1 player1, 2 player2/bot

export interface Connect4State {
  grid: C4Cell[][]; // [row][col], row 0 is top
  turn: 1 | 2;
  winner: 0 | 1 | 2 | 'DRAW';
  winCells: [number, number][] | null;
  lastMove: [number, number] | null;
}

export const C4_ROWS = 6;
export const C4_COLS = 7;

export function createConnect4State(): Connect4State {
  return {
    grid: Array.from({ length: C4_ROWS }, () => Array<C4Cell>(C4_COLS).fill(0)),
    turn: 1,
    winner: 0,
    winCells: null,
    lastMove: null,
  };
}

export function checkConnect4Winner(grid: C4Cell[][]): { winner: 0 | 1 | 2 | 'DRAW'; winCells: [number, number][] | null } {
  const dirs: [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      const cell = grid[r][c];
      if (cell === 0) continue;
      for (const [dr, dc] of dirs) {
        const line: [number, number][] = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= C4_ROWS || nc < 0 || nc >= C4_COLS || grid[nr][nc] !== cell) break;
          line.push([nr, nc]);
        }
        if (line.length === 4) {
          return { winner: cell, winCells: line };
        }
      }
    }
  }
  const full = grid[0].every((c) => c !== 0);
  return { winner: full ? 'DRAW' : 0, winCells: null };
}

export function getConnect4DropRow(grid: C4Cell[][], col: number): number {
  if (col < 0 || col >= C4_COLS) return -1;
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (grid[r][col] === 0) return r;
  }
  return -1;
}

export function applyConnect4Move(state: Connect4State, col: number): Connect4State | null {
  if (state.winner !== 0) return null;
  const row = getConnect4DropRow(state.grid, col);
  if (row === -1) return null;

  const nextGrid = state.grid.map((r) => [...r]);
  nextGrid[row][col] = state.turn;
  const { winner, winCells } = checkConnect4Winner(nextGrid);
  return {
    grid: nextGrid,
    turn: state.turn === 1 ? 2 : 1,
    winner,
    winCells,
    lastMove: [row, col],
  };
}

export function chooseConnect4BotCol(state: Connect4State, botPlayer: 1 | 2): number {
  const humanPlayer: 1 | 2 = botPlayer === 1 ? 2 : 1;
  const validCols: number[] = [];
  for (let c = 0; c < C4_COLS; c++) {
    if (getConnect4DropRow(state.grid, c) !== -1) validCols.push(c);
  }
  if (validCols.length === 0) return -1;

  // 1. Take immediate win
  for (const col of validCols) {
    const r = getConnect4DropRow(state.grid, col);
    const copy = state.grid.map((row) => [...row]);
    copy[r][col] = botPlayer;
    if (checkConnect4Winner(copy).winner === botPlayer) return col;
  }
  // 2. Block immediate opponent win
  for (const col of validCols) {
    const r = getConnect4DropRow(state.grid, col);
    const copy = state.grid.map((row) => [...row]);
    copy[r][col] = humanPlayer;
    if (checkConnect4Winner(copy).winner === humanPlayer) return col;
  }
  // 3. Avoid giving opponent a winning move right above
  const safeCols = validCols.filter((col) => {
    const r = getConnect4DropRow(state.grid, col);
    if (r === 0) return true;
    const copy = state.grid.map((row) => [...row]);
    copy[r][col] = botPlayer;
    copy[r - 1][col] = humanPlayer;
    return checkConnect4Winner(copy).winner !== humanPlayer;
  });
  const pool = safeCols.length > 0 ? safeCols : validCols;
  // Prefer center columns
  const scored = pool.map((col) => ({
    col,
    score: 3 - Math.abs(col - 3) + Math.random() * 0.6,
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored[0].col;
}

// --- Word Scramble Sprint ---
export interface ScrambleWord {
  word: string;
  hint: string;
}

export const SCRAMBLE_WORDS: ScrambleWord[] = [
  { word: 'SOJOURN', hint: 'A temporary stay' },
  { word: 'CANDOR', hint: 'Frankness and openness' },
  { word: 'LACONIC', hint: 'Using very few words' },
  { word: 'ZENITH', hint: 'Highest peak or point' },
  { word: 'PRISM', hint: 'Refracts light into a spectrum' },
  { word: 'CIPHER', hint: 'A secret or disguised writing' },
  { word: 'VERTEX', hint: 'Angular point of a polygon' },
  { word: 'MIRAGE', hint: 'Optical illusion in desert heat' },
  { word: 'GAMBIT', hint: 'Opening sacrifice for advantage' },
  { word: 'QUARTZ', hint: 'Crystalline mineral used in clocks' },
  { word: 'BEACON', hint: 'Guiding signal light' },
  { word: 'VECTOR', hint: 'Quantity with magnitude and direction' },
  { word: 'SOLSTICE', hint: 'Longest or shortest day of the year' },
  { word: 'SYNAPSE', hint: 'Junction between two neurons' },
];

// --- Memory Flip Symbols ---
export const MEMORY_SYMBOLS = [
  { id: 'bolt', icon: 'bolt', label: 'Spark' },
  { id: 'crown', icon: 'chess_knight', label: 'Knight' },
  { id: 'rocket', icon: 'rocket_launch', label: 'Rocket' },
  { id: 'trophy', icon: 'emoji_events', label: 'Trophy' },
  { id: 'diamond', icon: 'diamond', label: 'Gem' },
  { id: 'flame', icon: 'local_fire_department', label: 'Flame' },
  { id: 'shield', icon: 'shield', label: 'Shield' },
  { id: 'star', icon: 'stars', label: 'Star' },
] as const;
