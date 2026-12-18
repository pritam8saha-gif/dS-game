import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  applyTicTacToeMove,
  chooseTicTacToeBotMove,
  createTicTacToeState,
  type TicTacToeState,
} from '../../games/boardGamesEngine.ts';
import type { PlayerProfile, RoomState } from '../../types.ts';
import { soundEngine } from '../../utils/sound.ts';

interface TicTacToeGameProps {
  user: PlayerProfile;
  room: RoomState | null;
  onMultiplayerAction?: (action: Record<string, unknown>) => void;
  onRecordResult: (gameTitle: string, score: number, won: boolean, coinsEarned: number) => void;
  onExit: () => void;
}

export const TicTacToeGame: React.FC<TicTacToeGameProps> = ({
  user,
  room,
  onMultiplayerAction,
  onRecordResult,
  onExit,
}) => {
  const isMultiplayer = Boolean(room);
  const [soloState, setSoloState] = useState<TicTacToeState>(() => createTicTacToeState());
  const [scoreBoard, setScoreBoard] = useState({ you: 0, opp: 0, draws: 0 });
  const recordedRef = useRef(false);

  const state: TicTacToeState = isMultiplayer && room?.boardState ? (room.boardState as TicTacToeState) : soloState;

  const myMark: 'X' | 'O' = useMemo(() => {
    if (!isMultiplayer || !room) return 'X';
    const idx = room.players.findIndex((p) => p.id === user.id);
    return idx === 1 ? 'O' : 'X';
  }, [isMultiplayer, room, user.id]);

  const isMyTurn = state.turn === myMark && !state.winner;

  useEffect(() => {
    if (isMultiplayer || state.winner || state.turn !== 'O') return;
    const timer = setTimeout(() => {
      const idx = chooseTicTacToeBotMove(state, 'O');
      if (idx !== -1) {
        soundEngine.playTick();
        const next = applyTicTacToeMove(state, idx);
        if (next) setSoloState(next);
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [isMultiplayer, state]);

  useEffect(() => {
    if (isMultiplayer || !state.winner || recordedRef.current) return;
    recordedRef.current = true;
    const won = state.winner === 'X';
    const draw = state.winner === 'DRAW';
    setScoreBoard((prev) => ({
      you: prev.you + (won ? 1 : 0),
      opp: prev.opp + (state.winner === 'O' ? 1 : 0),
      draws: prev.draws + (draw ? 1 : 0),
    }));
    const score = won ? 180 : draw ? 90 : 40;
    const coins = won ? 95 : draw ? 50 : 20;
    if (won) soundEngine.playVictory();
    else soundEngine.playWrong();
    onRecordResult('Tic-Tac-Toe Blitz', score, won, coins);
  }, [isMultiplayer, state.winner, onRecordResult]);

  const handleCellClick = (idx: number) => {
    if (!isMyTurn || state.board[idx] !== null) return;
    soundEngine.playLockIn();
    if (isMultiplayer && onMultiplayerAction) {
      onMultiplayerAction({ index: idx });
    } else {
      const next = applyTicTacToeMove(soloState, idx);
      if (next) setSoloState(next);
    }
  };

  const handleReset = () => {
    recordedRef.current = false;
    setSoloState(createTicTacToeState());
  };

  return (
    <main className="flex-1 max-w-5xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      <section className="lg:col-span-7 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant border-b-2 p-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-md">
          <span className="rounded-full px-3 py-1 bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
            Tic-Tac-Toe Blitz · {isMultiplayer ? `Room #${room?.code}` : 'Solo vs Bot'}
          </span>
          <span className="font-mono text-mono-md text-light-secondary dark:text-dark-secondary">
            {state.winner === 'DRAW'
              ? 'Draw Round!'
              : state.winner
                ? state.winner === myMark
                  ? 'You Won!'
                  : 'Opponent Won!'
                : isMyTurn
                  ? `Your Turn (${myMark})`
                  : 'Opponent Turn...'}
          </span>
        </div>

        <div className="w-full max-w-[360px] mx-auto grid grid-cols-3 gap-gutter-md aspect-square">
          {state.board.map((mark, idx) => {
            const isWin = state.winLine?.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                disabled={!isMyTurn || mark !== null}
                onClick={() => handleCellClick(idx)}
                aria-label={`Cell ${idx + 1}`}
                className={`rounded-lg border-2 border-b-4 flex items-center justify-center font-headline text-[54px] transition-transform duration-state-change active:translate-y-0.5 ${
                  isWin
                    ? 'bg-success/20 border-success'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary'
                } ${
                  mark === 'X'
                    ? 'text-light-primary dark:text-dark-primary'
                    : 'text-light-secondary-container dark:text-dark-secondary'
                }`}
              >
                {mark ?? ''}
              </button>
            );
          })}
        </div>
      </section>

      <aside className="lg:col-span-5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
          Session Tally
        </h2>

        {!isMultiplayer && (
          <div className="grid grid-cols-3 gap-gutter-sm">
            <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                You (X)
              </span>
              <p className="font-mono text-title-lg text-light-primary dark:text-dark-primary tabular-nums">
                {scoreBoard.you}
              </p>
            </div>
            <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Draws
              </span>
              <p className="font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {scoreBoard.draws}
              </p>
            </div>
            <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Bot (O)
              </span>
              <p className="font-mono text-title-lg text-light-secondary dark:text-dark-secondary tabular-nums">
                {scoreBoard.opp}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
          {!isMultiplayer && (
            <button
              type="button"
              onClick={handleReset}
              className="w-full rounded-full px-gutter-lg py-3 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container font-label text-label-lg hover:brightness-105"
            >
              Play Next Round
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="w-full rounded-full px-gutter-lg py-3 bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg"
          >
            Back to Lobby
          </button>
        </div>
      </aside>
    </main>
  );
};
