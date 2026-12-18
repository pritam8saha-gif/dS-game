import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  applyConnect4Move,
  C4_COLS,
  C4_ROWS,
  chooseConnect4BotCol,
  createConnect4State,
  getConnect4DropRow,
  type Connect4State,
} from '../../games/boardGamesEngine.ts';
import type { PlayerProfile, RoomState } from '../../types.ts';
import { soundEngine } from '../../utils/sound.ts';

interface Connect4GameProps {
  user: PlayerProfile;
  room: RoomState | null;
  onMultiplayerAction?: (action: Record<string, unknown>) => void;
  onRecordResult: (gameTitle: string, score: number, won: boolean, coinsEarned: number) => void;
  onExit: () => void;
}

export const Connect4Game: React.FC<Connect4GameProps> = ({
  user,
  room,
  onMultiplayerAction,
  onRecordResult,
  onExit,
}) => {
  const isMultiplayer = Boolean(room);
  const [soloState, setSoloState] = useState<Connect4State>(() => createConnect4State());
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const recordedRef = useRef(false);

  const state: Connect4State = isMultiplayer && room?.boardState ? (room.boardState as Connect4State) : soloState;

  const myPlayer: 1 | 2 = useMemo(() => {
    if (!isMultiplayer || !room) return 1;
    const idx = room.players.findIndex((p) => p.id === user.id);
    return idx === 1 ? 2 : 1;
  }, [isMultiplayer, room, user.id]);

  const isMyTurn = state.turn === myPlayer && state.winner === 0;

  // Bot move in solo mode
  useEffect(() => {
    if (isMultiplayer || state.winner !== 0 || state.turn !== 2) return;
    const timer = setTimeout(() => {
      const col = chooseConnect4BotCol(state, 2);
      if (col !== -1) {
        soundEngine.playTick();
        const next = applyConnect4Move(state, col);
        if (next) setSoloState(next);
      }
    }, 550);
    return () => clearTimeout(timer);
  }, [isMultiplayer, state]);

  // Record solo match result
  useEffect(() => {
    if (isMultiplayer || state.winner === 0 || recordedRef.current) return;
    recordedRef.current = true;
    const won = state.winner === 1;
    const draw = state.winner === 'DRAW';
    const score = won ? 260 : draw ? 120 : 50;
    const coins = won ? 130 : draw ? 65 : 25;
    if (won) soundEngine.playVictory();
    else soundEngine.playWrong();
    onRecordResult('Connect 4 Clash', score, won, coins);
  }, [isMultiplayer, state.winner, onRecordResult]);

  const handleDrop = (col: number) => {
    if (!isMyTurn || getConnect4DropRow(state.grid, col) === -1) return;
    soundEngine.playLockIn();
    if (isMultiplayer && onMultiplayerAction) {
      onMultiplayerAction({ col });
    } else {
      const next = applyConnect4Move(soloState, col);
      if (next) setSoloState(next);
    }
  };

  const handleReset = () => {
    recordedRef.current = false;
    setSoloState(createConnect4State());
  };

  const p1Name = isMultiplayer && room ? room.players[0]?.name ?? 'Player 1' : `${user.name} (You)`;
  const p2Name = isMultiplayer && room ? room.players[1]?.name ?? 'Player 2' : 'Tactician Bot';

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      <section className="lg:col-span-8 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant border-b-2 p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <span className="rounded-full px-3 py-1 bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
            Connect 4 Clash · {isMultiplayer ? `Room #${room?.code}` : 'Solo vs Bot'}
          </span>
          <span className="font-mono text-mono-md text-light-secondary dark:text-dark-secondary">
            {state.winner === 0
              ? isMyTurn
                ? 'Your Turn — Pick Column'
                : isMultiplayer
                  ? "Opponent's Turn"
                  : 'Bot Thinking...'
              : state.winner === 'DRAW'
                ? 'Board Full — Draw!'
                : state.winner === myPlayer
                  ? 'You Connected 4!'
                  : `${state.winner === 1 ? p1Name : p2Name} Wins!`}
          </span>
        </div>

        {/* 7x6 Board */}
        <div className="w-full max-w-[540px] mx-auto rounded-lg bg-light-surface-container-highest dark:bg-dark-surface-container-low border-2 border-light-outline-variant dark:border-dark-outline-variant p-3 sm:p-4">
          <div className="grid grid-cols-7 gap-2 sm:gap-2.5">
            {Array.from({ length: C4_ROWS }).map((_, r) =>
              Array.from({ length: C4_COLS }).map((__, c) => {
                const cell = state.grid[r][c];
                const isWinCell = state.winCells?.some(([wr, wc]) => wr === r && wc === c);
                const isHoverColumn = hoverCol === c && isMyTurn && getConnect4DropRow(state.grid, c) !== -1;

                let discClass = 'bg-light-surface-container dark:bg-dark-surface-container-highest';
                if (cell === 1) discClass = 'bg-light-primary dark:bg-dark-primary';
                else if (cell === 2) discClass = 'bg-light-secondary-container dark:bg-dark-secondary-container';

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    disabled={!isMyTurn || getConnect4DropRow(state.grid, c) === -1}
                    onMouseEnter={() => setHoverCol(c)}
                    onMouseLeave={() => setHoverCol(null)}
                    onClick={() => handleDrop(c)}
                    aria-label={`Column ${c + 1} Row ${r + 1}`}
                    className={`aspect-square rounded-full border-2 transition-transform duration-100 ${discClass} ${
                      isWinCell
                        ? 'border-white ring-4 ring-success scale-105'
                        : isHoverColumn && cell === 0
                          ? 'border-light-primary/60 dark:border-dark-primary/60'
                          : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60'
                    }`}
                  />
                );
              })
            )}
          </div>
        </div>
      </section>

      <aside className="lg:col-span-4 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
          Match Lineup
        </h2>

        <div className="flex flex-col gap-gutter-sm">
          <div
            className={`rounded-md p-3 border flex items-center justify-between ${
              state.turn === 1 && state.winner === 0
                ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high border-light-primary dark:border-dark-primary'
                : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant'
            }`}
          >
            <div className="flex items-center gap-gutter-sm">
              <span className="w-4 h-4 rounded-full bg-light-primary dark:bg-dark-primary" />
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {p1Name}
              </span>
            </div>
            <span className="font-mono text-label-sm text-light-primary dark:text-dark-primary">P1</span>
          </div>

          <div
            className={`rounded-md p-3 border flex items-center justify-between ${
              state.turn === 2 && state.winner === 0
                ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high border-light-secondary dark:border-dark-secondary'
                : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant'
            }`}
          >
            <div className="flex items-center gap-gutter-sm">
              <span className="w-4 h-4 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container" />
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {p2Name}
              </span>
            </div>
            <span className="font-mono text-label-sm text-light-secondary dark:text-dark-secondary">P2</span>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
          {!isMultiplayer && (
            <button
              type="button"
              onClick={handleReset}
              className="w-full rounded-full px-gutter-lg py-3 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container font-label text-label-lg hover:brightness-105"
            >
              Play Again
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
