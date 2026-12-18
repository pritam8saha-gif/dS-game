// Pure TypeScript Chess Engine with full legal rules, SAN notation, and minimax bot

export type PieceColor = 'w' | 'b';
export type PieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';

export interface ChessPiece {
  color: PieceColor;
  type: PieceType;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessMove {
  from: [number, number];
  to: [number, number];
  promotion?: PieceType;
  isCastle?: 'K' | 'Q';
  isEnPassant?: boolean;
  captured?: ChessPiece | null;
  san?: string;
}

export interface ChessState {
  board: (ChessPiece | null)[][]; // [row 0..7 (rank 8..1)][col 0..7 (file a..h)]
  turn: PieceColor;
  castling: CastlingRights;
  enPassant: [number, number] | null;
  halfMoveClock: number;
  fullMoveNumber: number;
  history: string[]; // SAN strings
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  lastMove: { from: [number, number]; to: [number, number] } | null;
  status: 'PLAYING' | 'CHECK' | 'CHECKMATE' | 'STALEMATE' | 'DRAW';
  winner: PieceColor | 'DRAW' | null;
}

const PIECE_VALUES: Record<PieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function createChessState(): ChessState {
  const emptyRow = (): (ChessPiece | null)[] => Array(8).fill(null);
  const board: (ChessPiece | null)[][] = Array.from({ length: 8 }, emptyRow);

  const backRank: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRank[c] };
    board[1][c] = { color: 'b', type: 'P' };
    board[6][c] = { color: 'w', type: 'P' };
    board[7][c] = { color: 'w', type: backRank[c] };
  }

  return {
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    history: [],
    capturedByWhite: [],
    capturedByBlack: [],
    lastMove: null,
    status: 'PLAYING',
    winner: null,
  };
}

function cloneBoard(board: (ChessPiece | null)[][]): (ChessPiece | null)[][] {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function isSquareAttacked(
  board: (ChessPiece | null)[][],
  targetR: number,
  targetC: number,
  byColor: PieceColor
): boolean {
  // Pawns
  const pawnDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = targetR + pawnDir;
    const pc = targetC + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === 'P') return true;
    }
  }

  // Knights
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = targetR + dr;
    const nc = targetC + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'N') return true;
    }
  }

  // King
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = targetR + dr;
      const kc = targetC + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === byColor && p.type === 'K') return true;
      }
    }
  }

  // Orthogonal (R/Q)
  const orthoDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of orthoDirs) {
    let r = targetR + dr;
    let c = targetC + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'R' || p.type === 'Q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal (B/Q)
  const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diagDirs) {
    let r = targetR + dr;
    let c = targetC + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'B' || p.type === 'Q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

export function findKing(board: (ChessPiece | null)[][], color: PieceColor): [number, number] | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'K') return [r, c];
    }
  }
  return null;
}

export function isInCheck(board: (ChessPiece | null)[][], color: PieceColor): boolean {
  const kingPos = findKing(board, color);
  if (!kingPos) return false;
  const opp: PieceColor = color === 'w' ? 'b' : 'w';
  return isSquareAttacked(board, kingPos[0], kingPos[1], opp);
}

function generatePseudoMoves(state: ChessState, color: PieceColor): ChessMove[] {
  const moves: ChessMove[] = [];
  const { board, castling, enPassant } = state;
  const opp: PieceColor = color === 'w' ? 'b' : 'w';

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece.color !== color) continue;

      if (piece.type === 'P') {
        const dir = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;
        const promoRow = color === 'w' ? 0 : 7;

        const r1 = r + dir;
        if (inBounds(r1, c) && !board[r1][c]) {
          if (r1 === promoRow) {
            moves.push({ from: [r, c], to: [r1, c], promotion: 'Q' });
          } else {
            moves.push({ from: [r, c], to: [r1, c] });
            const r2 = r + dir * 2;
            if (r === startRow && !board[r2][c]) {
              moves.push({ from: [r, c], to: [r2, c] });
            }
          }
        }

        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inBounds(r1, nc)) continue;
          const target = board[r1][nc];
          if (target && target.color === opp) {
            if (r1 === promoRow) {
              moves.push({ from: [r, c], to: [r1, nc], promotion: 'Q', captured: target });
            } else {
              moves.push({ from: [r, c], to: [r1, nc], captured: target });
            }
          } else if (enPassant && enPassant[0] === r1 && enPassant[1] === nc) {
            const epTarget = board[r][nc];
            if (epTarget && epTarget.color === opp && epTarget.type === 'P') {
              moves.push({ from: [r, c], to: [r1, nc], isEnPassant: true, captured: epTarget });
            }
          }
        }
      } else if (piece.type === 'N') {
        const offsets = [
          [-2, -1], [-2, 1], [-1, -2], [-1, 2],
          [1, -2], [1, 2], [2, -1], [2, 1],
        ];
        for (const [dr, dc] of offsets) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const t = board[nr][nc];
          if (!t || t.color === opp) {
            moves.push({ from: [r, c], to: [nr, nc], captured: t });
          }
        }
      } else if (piece.type === 'B' || piece.type === 'R' || piece.type === 'Q') {
        const dirs: [number, number][] = [];
        if (piece.type === 'B' || piece.type === 'Q') {
          dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        }
        if (piece.type === 'R' || piece.type === 'Q') {
          dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        }
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            const t = board[nr][nc];
            if (!t) {
              moves.push({ from: [r, c], to: [nr, nc] });
            } else {
              if (t.color === opp) {
                moves.push({ from: [r, c], to: [nr, nc], captured: t });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (piece.type === 'K') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const t = board[nr][nc];
            if (!t || t.color === opp) {
              moves.push({ from: [r, c], to: [nr, nc], captured: t });
            }
          }
        }

        // Castling
        const homeRow = color === 'w' ? 7 : 0;
        if (r === homeRow && c === 4 && !isInCheck(board, color)) {
          const canK = color === 'w' ? castling.wK : castling.bK;
          const canQ = color === 'w' ? castling.wQ : castling.bQ;
          if (
            canK &&
            !board[homeRow][5] &&
            !board[homeRow][6] &&
            board[homeRow][7]?.type === 'R' &&
            board[homeRow][7]?.color === color &&
            !isSquareAttacked(board, homeRow, 5, opp) &&
            !isSquareAttacked(board, homeRow, 6, opp)
          ) {
            moves.push({ from: [homeRow, 4], to: [homeRow, 6], isCastle: 'K' });
          }
          if (
            canQ &&
            !board[homeRow][3] &&
            !board[homeRow][2] &&
            !board[homeRow][1] &&
            board[homeRow][0]?.type === 'R' &&
            board[homeRow][0]?.color === color &&
            !isSquareAttacked(board, homeRow, 3, opp) &&
            !isSquareAttacked(board, homeRow, 2, opp)
          ) {
            moves.push({ from: [homeRow, 4], to: [homeRow, 2], isCastle: 'Q' });
          }
        }
      }
    }
  }
  return moves;
}

function applyMoveToBoard(board: (ChessPiece | null)[][], move: ChessMove): (ChessPiece | null)[][] {
  const next = cloneBoard(board);
  const piece = next[move.from[0]][move.from[1]];
  if (!piece) return next;

  next[move.from[0]][move.from[1]] = null;
  if (move.isEnPassant) {
    next[move.from[0]][move.to[1]] = null;
  }
  if (move.isCastle === 'K') {
    const row = move.from[0];
    next[row][5] = next[row][7];
    next[row][7] = null;
  } else if (move.isCastle === 'Q') {
    const row = move.from[0];
    next[row][3] = next[row][0];
    next[row][0] = null;
  }

  next[move.to[0]][move.to[1]] = move.promotion ? { color: piece.color, type: move.promotion } : piece;
  return next;
}

export function getLegalMoves(state: ChessState, fromR?: number, fromC?: number): ChessMove[] {
  if (state.status === 'CHECKMATE' || state.status === 'STALEMATE' || state.status === 'DRAW') {
    return [];
  }
  const pseudo = generatePseudoMoves(state, state.turn);
  const filtered = pseudo.filter((m) => {
    if (fromR !== undefined && (m.from[0] !== fromR || m.from[1] !== fromC)) return false;
    const nextBoard = applyMoveToBoard(state.board, m);
    return !isInCheck(nextBoard, state.turn);
  });
  return filtered;
}

function toSquareName(r: number, c: number): string {
  return `${FILES[c]}${8 - r}`;
}

export function makeChessMove(state: ChessState, from: [number, number], to: [number, number]): ChessState | null {
  const legal = getLegalMoves(state, from[0], from[1]);
  const chosen = legal.find((m) => m.to[0] === to[0] && m.to[1] === to[1]);
  if (!chosen) return null;

  const movingPiece = state.board[from[0]][from[1]]!;
  const nextBoard = applyMoveToBoard(state.board, chosen);
  const nextTurn: PieceColor = state.turn === 'w' ? 'b' : 'w';

  const nextCastling = { ...state.castling };
  if (movingPiece.type === 'K') {
    if (movingPiece.color === 'w') {
      nextCastling.wK = false;
      nextCastling.wQ = false;
    } else {
      nextCastling.bK = false;
      nextCastling.bQ = false;
    }
  }
  if (movingPiece.type === 'R') {
    if (from[0] === 7 && from[1] === 0) nextCastling.wQ = false;
    if (from[0] === 7 && from[1] === 7) nextCastling.wK = false;
    if (from[0] === 0 && from[1] === 0) nextCastling.bQ = false;
    if (from[0] === 0 && from[1] === 7) nextCastling.bK = false;
  }
  if (to[0] === 7 && to[1] === 0) nextCastling.wQ = false;
  if (to[0] === 7 && to[1] === 7) nextCastling.wK = false;
  if (to[0] === 0 && to[1] === 0) nextCastling.bQ = false;
  if (to[0] === 0 && to[1] === 7) nextCastling.bK = false;

  let nextEnPassant: [number, number] | null = null;
  if (movingPiece.type === 'P' && Math.abs(to[0] - from[0]) === 2) {
    nextEnPassant = [(from[0] + to[0]) / 2, from[1]];
  }

  const capturedByWhite = [...state.capturedByWhite];
  const capturedByBlack = [...state.capturedByBlack];
  if (chosen.captured) {
    if (state.turn === 'w') capturedByWhite.push(chosen.captured.type);
    else capturedByBlack.push(chosen.captured.type);
  }

  // Build algebraic notation
  let san = '';
  if (chosen.isCastle === 'K') {
    san = 'O-O';
  } else if (chosen.isCastle === 'Q') {
    san = 'O-O-O';
  } else {
    const pieceLetter = movingPiece.type === 'P' ? '' : movingPiece.type;
    const captureStr = chosen.captured ? (movingPiece.type === 'P' ? `${FILES[from[1]]}x` : 'x') : '';
    const promoStr = chosen.promotion ? `=${chosen.promotion}` : '';
    san = `${pieceLetter}${captureStr}${toSquareName(to[0], to[1])}${promoStr}`;
  }

  const nextHalfMove = movingPiece.type === 'P' || chosen.captured ? 0 : state.halfMoveClock + 1;
  const nextFullMove = state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber;

  const tempState: ChessState = {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEnPassant,
    halfMoveClock: nextHalfMove,
    fullMoveNumber: nextFullMove,
    history: state.history,
    capturedByWhite,
    capturedByBlack,
    lastMove: { from, to },
    status: 'PLAYING',
    winner: null,
  };

  const oppInCheck = isInCheck(nextBoard, nextTurn);
  const oppLegal = getLegalMoves(tempState);

  let status: ChessState['status'] = 'PLAYING';
  let winner: ChessState['winner'] = null;

  if (oppLegal.length === 0) {
    if (oppInCheck) {
      status = 'CHECKMATE';
      winner = state.turn;
      san += '#';
    } else {
      status = 'STALEMATE';
      winner = 'DRAW';
    }
  } else if (nextHalfMove >= 100) {
    status = 'DRAW';
    winner = 'DRAW';
  } else if (oppInCheck) {
    status = 'CHECK';
    san += '+';
  }

  return {
    ...tempState,
    history: [...state.history, san],
    status,
    winner,
  };
}

function evaluateBoard(board: (ChessPiece | null)[][]): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = PIECE_VALUES[p.type];
      // Small center control bonus
      const centerBonus = (3.5 - Math.abs(3.5 - r)) * 4 + (3.5 - Math.abs(3.5 - c)) * 4;
      const signed = (val + centerBonus) * (p.color === 'w' ? 1 : -1);
      score += signed;
    }
  }
  return score;
}

export function chooseChessBotMove(state: ChessState): ChessMove | null {
  const moves = getLegalMoves(state);
  if (moves.length === 0) return null;

  const maximizing = state.turn === 'w';
  let bestScore = maximizing ? -Infinity : Infinity;
  let bestMoves: ChessMove[] = [];

  for (const move of moves) {
    const next = makeChessMove(state, move.from, move.to);
    if (!next) continue;

    let score: number;
    if (next.status === 'CHECKMATE') {
      score = maximizing ? 99999 : -99999;
    } else if (next.status === 'STALEMATE' || next.status === 'DRAW') {
      score = 0;
    } else {
      // Depth 1 reply evaluation (fast & responsive)
      const replies = getLegalMoves(next);
      if (replies.length === 0) {
        score = evaluateBoard(next.board);
      } else {
        let replyBest = maximizing ? Infinity : -Infinity;
        for (const rMove of replies) {
          const b2 = applyMoveToBoard(next.board, rMove);
          const ev = evaluateBoard(b2);
          if (maximizing) {
            if (ev < replyBest) replyBest = ev;
          } else {
            if (ev > replyBest) replyBest = ev;
          }
        }
        score = replyBest;
      }
    }

    if (maximizing) {
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [move];
      } else if (Math.abs(score - bestScore) < 2) {
        bestMoves.push(move);
      }
    } else {
      if (score < bestScore) {
        bestScore = score;
        bestMoves = [move];
      } else if (Math.abs(score - bestScore) < 2) {
        bestMoves.push(move);
      }
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)] || moves[0];
}

export function getMaterialDelta(state: ChessState): number {
  let wMat = 0;
  let bMat = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p || p.type === 'K') continue;
      if (p.color === 'w') wMat += PIECE_VALUES[p.type] / 100;
      else bMat += PIECE_VALUES[p.type] / 100;
    }
  }
  return Math.round(wMat - bMat);
}
