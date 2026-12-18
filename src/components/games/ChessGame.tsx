import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  chooseChessBotMove,
  createChessState,
  getLegalMoves,
  getMaterialDelta,
  isInCheck,
  makeChessMove,
  type ChessPiece,
  type ChessState,
  type PieceColor,
  type PieceType,
} from '../../games/chessEngine.ts';
import type { PlayerProfile, RoomState } from '../../types.ts';
import { soundEngine } from '../../utils/sound.ts';

interface ChessGameProps {
  user: PlayerProfile;
  room: RoomState | null;
  onMultiplayerAction?: (action: Record<string, unknown>) => void;
  onRecordResult: (gameTitle: string, score: number, won: boolean, coinsEarned: number) => void;
  onExit: () => void;
}

const PIECE_UNICODE: Record<PieceColor, Record<PieceType, string>> = {
  w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' },
  b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' },
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export const ChessGame: React.FC<ChessGameProps> = ({
  user,
  room,
  onMultiplayerAction,
  onRecordResult,
  onExit,
}) => {
  const isMultiplayer = Boolean(room);
  const [soloState, setSoloState] = useState<ChessState>(() => createChessState());
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [recorded, setRecorded] = useState(false);
  const recordedRef = useRef(false);

  const state: ChessState = isMultiplayer && room?.boardState ? (room.boardState as ChessState) : soloState;

  const myColor: PieceColor = useMemo(() => {
    if (!isMultiplayer || !room) return 'w';
    const idx = room.players.findIndex((p) => p.id === user.id);
    return idx === 1 ? 'b' : 'w';
  }, [isMultiplayer, room, user.id]);

  const isMyTurn = state.turn === myColor && !state.winner;

  const legalFromSelected = useMemo(() => {
    if (!selected || !isMyTurn) return [];
    return getLegalMoves(state, selected[0], selected[1]);
  }, [selected, isMyTurn, state]);

  // Bot turn in solo mode
  useEffect(() => {
    if (isMultiplayer || state.winner || state.turn !== 'b') return;
    const timer = setTimeout(() => {
      const botMove = chooseChessBotMove(state);
      if (botMove) {
        const next = makeChessMove(state, botMove.from, botMove.to);
        if (next) {
          if (botMove.captured) soundEngine.playLockIn();
          else soundEngine.playTick();
          setSoloState(next);
        }
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [isMultiplayer, state]);

  // Record solo match result once
  useEffect(() => {
    if (isMultiplayer || !state.winner || recordedRef.current) return;
    recordedRef.current = true;
    setRecorded(true);
    const won = state.winner === 'w';
    const isDraw = state.winner === 'DRAW';
    const score = won ? 320 : isDraw ? 140 : 60;
    const coins = won ? 160 : isDraw ? 70 : 30;
    if (won) soundEngine.playVictory();
    else soundEngine.playWrong();
    onRecordResult('Chess Clash', score, won, coins);
  }, [isMultiplayer, state.winner, onRecordResult]);

  const handleSquareClick = (r: number, c: number) => {
    if (!isMyTurn) return;

    if (selected) {
      const move = legalFromSelected.find((m) => m.to[0] === r && m.to[1] === c);
      if (move) {
        setSelected(null);
        if (move.captured) soundEngine.playCorrect();
        else soundEngine.playLockIn();

        if (isMultiplayer && onMultiplayerAction) {
          onMultiplayerAction({ from: move.from, to: move.to });
        } else {
          const next = makeChessMove(soloState, move.from, move.to);
          if (next) setSoloState(next);
        }
        return;
      }
    }

    const piece = state.board[r][c];
    if (piece && piece.color === myColor) {
      if (selected && selected[0] === r && selected[1] === c) {
        setSelected(null);
      } else {
        setSelected([r, c]);
      }
    } else {
      setSelected(null);
    }
  };

  const handleResetSolo = () => {
    recordedRef.current = false;
    setRecorded(false);
    setSelected(null);
    setSoloState(createChessState());
  };

  const materialDelta = getMaterialDelta(state);
  const rows = myColor === 'b' ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = myColor === 'b' ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const whiteName = isMultiplayer && room ? room.players[0]?.name ?? 'White' : `${user.name} (You)`;
  const blackName = isMultiplayer && room ? room.players[1]?.name ?? 'Opponent' : 'Shatranj Bot';

  const renderPiece = (p: ChessPiece) => (
    <span
      className={`text-[30px] sm:text-[36px] leading-none select-none drop-shadow-sm ${
        p.color === 'w'
          ? 'text-[#FFFFFF] [text-shadow:0_1px_3px_rgba(0,0,0,0.85)]'
          : 'text-[#111618] [text-shadow:0_1px_2px_rgba(255,255,255,0.45)]'
      }`}
    >
      {PIECE_UNICODE[p.color][p.type]}
    </span>
  );

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      {/* Left 8 cols: Chessboard */}
      <section className="lg:col-span-8 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant border-b-2 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="rounded-full px-3 py-1 bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
              Chess Clash · {isMultiplayer ? `Room #${room?.code}` : 'Solo vs Bot'}
            </span>
            {state.status === 'CHECK' && (
              <span className="rounded-full px-2.5 py-1 bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm uppercase">
                Check!
              </span>
            )}
          </div>
          <div className="flex items-center gap-gutter-sm">
            <span className="font-mono text-mono-md text-light-secondary dark:text-dark-secondary">
              {state.winner
                ? state.winner === 'DRAW'
                  ? 'Draw Game'
                  : state.winner === 'w'
                    ? 'White Wins!'
                    : 'Black Wins!'
                : state.turn === myColor
                  ? 'Your Turn'
                  : isMultiplayer
                    ? "Opponent's Turn"
                    : 'Bot Thinking...'}
            </span>
          </div>
        </div>

        {/* Opponent Header */}
        <div className="flex items-center justify-between rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-2">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-3 h-3 rounded-full bg-[#1B2022] border border-light-outline dark:border-dark-outline" />
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {myColor === 'w' ? blackName : whiteName}
            </span>
          </div>
          <div className="flex items-center gap-1 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {(myColor === 'w' ? state.capturedByBlack : state.capturedByWhite).map((t, i) => (
              <span key={i}>{PIECE_UNICODE[myColor][t]}</span>
            ))}
            {materialDelta < 0 && myColor === 'w' && (
              <span className="ml-1 text-light-secondary dark:text-dark-secondary">+{Math.abs(materialDelta)}</span>
            )}
          </div>
        </div>

        {/* 8x8 Board */}
        <div className="w-full max-w-[560px] mx-auto aspect-square rounded-md overflow-hidden border-2 border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-8 grid-rows-8">
          {rows.map((r) =>
            cols.map((c) => {
              const isLight = (r + c) % 2 === 0;
              const piece = state.board[r][c];
              const isSelected = selected?.[0] === r && selected?.[1] === c;
              const isLegalTarget = legalFromSelected.some((m) => m.to[0] === r && m.to[1] === c);
              const isLastMove =
                (state.lastMove?.from[0] === r && state.lastMove?.from[1] === c) ||
                (state.lastMove?.to[0] === r && state.lastMove?.to[1] === c);
              const isCheckedKing =
                piece?.type === 'K' && isInCheck(state.board, piece.color) && state.turn === piece.color;

              let bgClass = isLight ? 'bg-[#DDE6CB]' : 'bg-[#424936]';
              if (isLastMove) bgClass = isLight ? 'bg-[#C9DE9A]' : 'bg-[#566838]';
              if (isSelected) bgClass = 'bg-light-primary-container dark:bg-dark-primary-container';
              if (isCheckedKing) bgClass = 'bg-light-error dark:bg-dark-error';

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleSquareClick(r, c)}
                  aria-label={`${FILES[c]}${8 - r}`}
                  className={`relative flex items-center justify-center transition-colors duration-state-change focus:outline-none ${bgClass}`}
                >
                  {c === (myColor === 'b' ? 7 : 0) && (
                    <span
                      className={`absolute top-0.5 left-1 font-mono text-[10px] leading-none ${
                        isLight ? 'text-[#424936]' : 'text-[#DDE6CB]'
                      }`}
                    >
                      {8 - r}
                    </span>
                  )}
                  {r === (myColor === 'b' ? 0 : 7) && (
                    <span
                      className={`absolute bottom-0.5 right-1 font-mono text-[10px] leading-none ${
                        isLight ? 'text-[#424936]' : 'text-[#DDE6CB]'
                      }`}
                    >
                      {FILES[c]}
                    </span>
                  )}

                  {piece && renderPiece(piece)}

                  {isLegalTarget && !piece && (
                    <span className="w-3.5 h-3.5 rounded-full bg-dark-primary/75 ring-2 ring-dark-on-primary/50" />
                  )}
                  {isLegalTarget && piece && (
                    <span className="absolute inset-1 rounded-full border-4 border-dark-primary/85 pointer-events-none" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Self Footer */}
        <div className="flex items-center justify-between rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-2">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-3 h-3 rounded-full bg-white border border-light-outline" />
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {myColor === 'w' ? whiteName : blackName}
            </span>
          </div>
          <div className="flex items-center gap-1 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {(myColor === 'w' ? state.capturedByWhite : state.capturedByBlack).map((t, i) => (
              <span key={i}>{PIECE_UNICODE[myColor === 'w' ? 'b' : 'w'][t]}</span>
            ))}
            {materialDelta > 0 && myColor === 'w' && (
              <span className="ml-1 text-light-primary dark:text-dark-primary">+{materialDelta}</span>
            )}
          </div>
        </div>
      </section>

      {/* Right 4 cols: Notation + Controls */}
      <aside className="lg:col-span-4 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
            Move Notation
          </h2>
          <span className="font-mono text-label-sm text-light-primary dark:text-dark-primary tabular-nums">
            {state.history.length} moves
          </span>
        </div>

        {state.winner && (
          <div className="rounded-md bg-success text-on-success p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg">
              {state.status === 'CHECKMATE'
                ? `Checkmate! ${state.winner === 'w' ? 'White' : 'Black'} wins`
                : 'Stalemate / Draw'}
            </span>
            {recorded && (
              <span className="font-body text-label-sm">
                Match rewards synced to your player profile.
              </span>
            )}
          </div>
        )}

        <div className="max-h-72 overflow-y-auto rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-3">
          {state.history.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              White moves first. Tap any piece to view legal moves.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-mono-md tabular-nums">
              {Array.from({ length: Math.ceil(state.history.length / 2) }).map((_, i) => (
                <React.Fragment key={i}>
                  <span className="text-light-on-surface dark:text-dark-on-surface">
                    {i + 1}. {state.history[i * 2]}
                  </span>
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {state.history[i * 2 + 1] ?? ''}
                  </span>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
          {!isMultiplayer && (
            <button
              type="button"
              onClick={handleResetSolo}
              className="w-full rounded-full px-gutter-lg py-3 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container font-label text-label-lg hover:brightness-105"
            >
              Play Again
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="w-full rounded-full px-gutter-lg py-3 bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest"
          >
            Back to Lobby
          </button>
        </div>
      </aside>
    </main>
  );
};
