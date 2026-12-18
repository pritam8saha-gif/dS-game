import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  chooseLudoBotToken,
  createLudoState,
  getMovableTokenIndices,
  getTokenBoardCoord,
  HOME_STRETCH_COORDS,
  LUDO_OUTER_TRACK,
  moveLudoToken,
  rollLudoDice,
  SAFE_TRACK_INDICES,
  START_TRACK_INDEX,
  type LudoColor,
  type LudoState,
} from '../../games/ludoEngine.ts';
import type { PlayerProfile, RoomState } from '../../types.ts';
import { soundEngine } from '../../utils/sound.ts';

interface LudoGameProps {
  user: PlayerProfile;
  room: RoomState | null;
  onMultiplayerAction?: (action: Record<string, unknown>) => void;
  onRecordResult: (gameTitle: string, score: number, won: boolean, coinsEarned: number) => void;
  onExit: () => void;
}

const COLOR_STYLES: Record<LudoColor, { bg: string; border: string; text: string; label: string }> = {
  red: { bg: 'bg-[#EF4444]', border: 'border-[#B91C1C]', text: 'text-white', label: 'Red' },
  green: { bg: 'bg-[#22C55E]', border: 'border-[#15803D]', text: 'text-[#052E16]', label: 'Green' },
  yellow: { bg: 'bg-[#F59E0B]', border: 'border-[#B45309]', text: 'text-[#451A03]', label: 'Yellow' },
  blue: { bg: 'bg-[#3B82F6]', border: 'border-[#1D4ED8]', text: 'text-white', label: 'Blue' },
};

const DICE_PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export const LudoGame: React.FC<LudoGameProps> = ({
  user,
  room,
  onMultiplayerAction,
  onRecordResult,
  onExit,
}) => {
  const isMultiplayer = Boolean(room);
  const [soloState, setSoloState] = useState<LudoState>(() => createLudoState(['red', 'green', 'yellow', 'blue']));
  const recordedRef = useRef(false);
  const [recorded, setRecorded] = useState(false);

  const state: LudoState = isMultiplayer && room?.boardState ? (room.boardState as LudoState) : soloState;

  const myColor: LudoColor = useMemo(() => {
    if (!isMultiplayer || !room) return 'red';
    const idx = room.players.findIndex((p) => p.id === user.id);
    return state.activeColors[idx >= 0 ? idx : 0] ?? 'red';
  }, [isMultiplayer, room, user.id, state.activeColors]);

  const currentColor = state.activeColors[state.turnIndex];
  const isMyTurn = currentColor === myColor && !state.winner;

  const movableTokens = useMemo(() => {
    if (!isMyTurn || state.phase !== 'MOVE' || state.dice === null) return [];
    return getMovableTokenIndices(state, myColor, state.dice);
  }, [isMyTurn, state, myColor]);

  // Bot turn automation in solo mode (bots control green, yellow, blue)
  useEffect(() => {
    if (isMultiplayer || state.winner || currentColor === 'red') return;
    const delay = state.phase === 'ROLL' ? 550 : 600;
    const timer = setTimeout(() => {
      if (state.phase === 'ROLL') {
        soundEngine.playTick();
        setSoloState((prev) => rollLudoDice(prev));
      } else if (state.phase === 'MOVE') {
        const chosen = chooseLudoBotToken(state);
        soundEngine.playLockIn();
        setSoloState((prev) => moveLudoToken(prev, chosen) ?? prev);
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [isMultiplayer, state, currentColor]);

  // Record solo match result once
  useEffect(() => {
    if (isMultiplayer || !state.winner || recordedRef.current) return;
    recordedRef.current = true;
    setRecorded(true);
    const won = state.winner === 'red';
    const finishedCount = state.tokens.red.filter((p) => p === 56).length;
    const score = won ? 400 : 80 + finishedCount * 45;
    const coins = won ? 200 : 40 + finishedCount * 20;
    if (won) soundEngine.playVictory();
    else soundEngine.playWrong();
    onRecordResult('Ludo Arena', score, won, coins);
  }, [isMultiplayer, state.winner, state.tokens.red, onRecordResult]);

  const handleRoll = () => {
    if (!isMyTurn || state.phase !== 'ROLL') return;
    soundEngine.playLockIn();
    if (isMultiplayer && onMultiplayerAction) {
      onMultiplayerAction({ type: 'roll' });
    } else {
      setSoloState((prev) => rollLudoDice(prev));
    }
  };

  const handleMoveToken = (tokenIdx: number) => {
    if (!isMyTurn || state.phase !== 'MOVE' || !movableTokens.includes(tokenIdx)) return;
    soundEngine.playCorrect();
    if (isMultiplayer && onMultiplayerAction) {
      onMultiplayerAction({ type: 'move', tokenIndex: tokenIdx });
    } else {
      setSoloState((prev) => moveLudoToken(prev, tokenIdx) ?? prev);
    }
  };

  const handlePlayAgainSolo = () => {
    recordedRef.current = false;
    setRecorded(false);
    setSoloState(createLudoState(['red', 'green', 'yellow', 'blue']));
  };

  // Precompute cell metadata for 15x15 grid
  const cellDecor = useMemo(() => {
    const map = new Map<string, { bg: string; isStar?: boolean }>();
    for (let i = 0; i < LUDO_OUTER_TRACK.length; i++) {
      const [r, c] = LUDO_OUTER_TRACK[i];
      let bg = 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high';
      if (i === START_TRACK_INDEX.red) bg = 'bg-[#EF4444]/85';
      else if (i === START_TRACK_INDEX.green) bg = 'bg-[#22C55E]/85';
      else if (i === START_TRACK_INDEX.yellow) bg = 'bg-[#F59E0B]/85';
      else if (i === START_TRACK_INDEX.blue) bg = 'bg-[#3B82F6]/85';
      map.set(`${r},${c}`, { bg, isStar: SAFE_TRACK_INDICES.has(i) });
    }
    for (const color of ['red', 'green', 'yellow', 'blue'] as LudoColor[]) {
      const bg =
        color === 'red'
          ? 'bg-[#EF4444]/75'
          : color === 'green'
            ? 'bg-[#22C55E]/75'
            : color === 'yellow'
              ? 'bg-[#F59E0B]/75'
              : 'bg-[#3B82F6]/75';
      for (const [r, c] of HOME_STRETCH_COORDS[color]) {
        map.set(`${r},${c}`, { bg });
      }
    }
    return map;
  }, []);

  // Gather all token positions for overlay rendering
  const renderedTokens = useMemo(() => {
    const items: {
      color: LudoColor;
      tokenIdx: number;
      row: number;
      col: number;
      canMove: boolean;
      finished: boolean;
    }[] = [];

    const coordCounts = new Map<string, number>();
    for (const color of state.activeColors) {
      state.tokens[color].forEach((progress, tokenIdx) => {
        const [r, c] = getTokenBoardCoord(color, tokenIdx, progress);
        const key = `${r.toFixed(1)},${c.toFixed(1)}`;
        coordCounts.set(key, (coordCounts.get(key) ?? 0) + 1);
      });
    }

    const seenCounts = new Map<string, number>();
    for (const color of state.activeColors) {
      state.tokens[color].forEach((progress, tokenIdx) => {
        const [baseR, baseC] = getTokenBoardCoord(color, tokenIdx, progress);
        const key = `${baseR.toFixed(1)},${baseC.toFixed(1)}`;
        const totalAtSpot = coordCounts.get(key) ?? 1;
        const idxAtSpot = seenCounts.get(key) ?? 0;
        seenCounts.set(key, idxAtSpot + 1);

        let offsetR = 0;
        let offsetC = 0;
        if (totalAtSpot > 1) {
          const angle = (idxAtSpot / totalAtSpot) * Math.PI * 2;
          offsetR = Math.sin(angle) * 0.18;
          offsetC = Math.cos(angle) * 0.18;
        }

        items.push({
          color,
          tokenIdx,
          row: baseR + offsetR,
          col: baseC + offsetC,
          canMove: color === myColor && isMyTurn && movableTokens.includes(tokenIdx),
          finished: progress === 56,
        });
      });
    }
    return items;
  }, [state.activeColors, state.tokens, myColor, isMyTurn, movableTokens]);

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      {/* Left 8 cols: 15x15 Ludo Board */}
      <section className="lg:col-span-8 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant border-b-2 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <span className="rounded-full px-3 py-1 bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
            Ludo Arena · {isMultiplayer ? `Room #${room?.code}` : '4-Player vs Smart Bots'}
          </span>
          <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
            {state.lastAction}
          </span>
        </div>

        {/* 15x15 Board Container */}
        <div className="relative w-full max-w-[560px] mx-auto aspect-square rounded-md overflow-hidden border-2 border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
          <div className="grid grid-cols-15 grid-rows-15 w-full h-full">
            {Array.from({ length: 15 }).map((_, r) =>
              Array.from({ length: 15 }).map((__, c) => {
                // Corner 6x6 Yards
                const inRedYard = r < 6 && c < 6;
                const inGreenYard = r < 6 && c >= 9;
                const inBlueYard = r >= 9 && c < 6;
                const inYellowYard = r >= 9 && c >= 9;
                const inCenterHome = r >= 6 && r <= 8 && c >= 6 && c <= 8;

                if (inRedYard || inGreenYard || inBlueYard || inYellowYard) {
                  const yardColor = inRedYard
                    ? 'bg-[#EF4444]/20'
                    : inGreenYard
                      ? 'bg-[#22C55E]/20'
                      : inYellowYard
                        ? 'bg-[#F59E0B]/20'
                        : 'bg-[#3B82F6]/20';
                  return <div key={`${r}-${c}`} className={yardColor} />;
                }

                if (inCenterHome) {
                  return (
                    <div
                      key={`${r}-${c}`}
                      className="bg-light-surface-container-high dark:bg-dark-surface-container-high flex items-center justify-center border border-light-outline-variant/20 dark:border-dark-outline-variant/20"
                    >
                      {r === 7 && c === 7 && (
                        <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary">
                          emoji_events
                        </span>
                      )}
                    </div>
                  );
                }

                const decor = cellDecor.get(`${r},${c}`);
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`border border-light-outline-variant/35 dark:border-dark-outline-variant/45 flex items-center justify-center ${
                      decor?.bg ?? 'bg-light-surface-container-low dark:bg-dark-surface-container'
                    }`}
                  >
                    {decor?.isStar && (
                      <span className="material-symbols-outlined text-[13px] text-light-on-surface/70 dark:text-white/80">
                        star
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Yard Base Circles */}
          {(['red', 'green', 'yellow', 'blue'] as LudoColor[]).map((c) => {
            const pos =
              c === 'red'
                ? 'top-[6.67%] left-[6.67%]'
                : c === 'green'
                  ? 'top-[6.67%] left-[66.67%]'
                  : c === 'yellow'
                    ? 'top-[66.67%] left-[66.67%]'
                    : 'top-[66.67%] left-[6.67%]';
            const ringColor =
              c === 'red'
                ? 'border-[#EF4444]'
                : c === 'green'
                  ? 'border-[#22C55E]'
                  : c === 'yellow'
                    ? 'border-[#F59E0B]'
                    : 'border-[#3B82F6]';
            return (
              <div
                key={`yard-${c}`}
                className={`absolute ${pos} w-[26.67%] h-[26.67%] rounded-md bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 border-2 ${ringColor} pointer-events-none`}
              />
            );
          })}

          {/* Active Tokens Overlay */}
          {renderedTokens.map((t) => {
            const style = COLOR_STYLES[t.color];
            const topPct = ((t.row + 0.5) / 15) * 100;
            const leftPct = ((t.col + 0.5) / 15) * 100;
            return (
              <button
                key={`${t.color}-${t.tokenIdx}`}
                type="button"
                disabled={!t.canMove}
                onClick={() => handleMoveToken(t.tokenIdx)}
                style={{ top: `${topPct}%`, left: `${leftPct}%` }}
                aria-label={`${t.color} token ${t.tokenIdx + 1}`}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-[5.2%] h-[5.2%] rounded-full border-2 flex items-center justify-center font-mono text-[10px] font-bold transition-all duration-200 ${style.bg} ${style.border} ${style.text} ${
                  t.canMove
                    ? 'ring-4 ring-white dark:ring-dark-primary scale-125 cursor-pointer z-20 animate-bounce'
                    : 'z-10 cursor-default'
                }`}
              >
                {t.tokenIdx + 1}
              </button>
            );
          })}
        </div>
      </section>

      {/* Right 4 cols: Dice + Player Roster */}
      <aside className="lg:col-span-4 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
            Dice &amp; Turn Order
          </h2>
          <span className="font-mono text-label-sm text-light-primary dark:text-dark-primary uppercase">
            {COLOR_STYLES[currentColor].label}&apos;s Turn
          </span>
        </div>

        {/* Interactive Dice Box */}
        <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-md">
          <div className="w-16 h-16 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border-2 border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-3 grid-rows-3 p-2 gap-1 shrink-0">
            {Array.from({ length: 9 }).map((_, idx) => {
              const active = state.dice ? DICE_PIPS[state.dice]?.includes(idx) : idx === 4;
              return (
                <span
                  key={idx}
                  className={`rounded-full w-full h-full ${
                    active ? 'bg-light-primary dark:bg-dark-primary' : 'bg-transparent'
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            disabled={!isMyTurn || state.phase !== 'ROLL'}
            onClick={handleRoll}
            className="flex-1 rounded-full px-gutter-md py-3.5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container font-label text-label-lg hover:brightness-105 transition-transform active:translate-y-0.5 disabled:opacity-45"
          >
            {isMyTurn
              ? state.phase === 'ROLL'
                ? 'Roll Dice'
                : 'Select Token'
              : `${COLOR_STYLES[currentColor].label} Playing...`}
          </button>
        </div>

        {state.winner && (
          <div className="rounded-md bg-success text-on-success p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg">
              {COLOR_STYLES[state.winner].label} wins the Ludo Arena!
            </span>
            {recorded && (
              <span className="font-body text-label-sm">
                Coins and stats synced to your SQLite profile.
              </span>
            )}
          </div>
        )}

        {/* Color Progress Cards */}
        <ol className="flex flex-col gap-gutter-sm">
          {state.activeColors.map((c, idx) => {
            const finished = state.tokens[c].filter((p) => p === 56).length;
            const active = currentColor === c && !state.winner;
            const playerLabel = isMultiplayer
              ? room?.players[idx]?.name ?? `Seat ${idx + 1}`
              : c === 'red'
                ? `${user.name} (You)`
                : `${COLOR_STYLES[c].label} Bot`;

            return (
              <li
                key={c}
                className={`rounded-md p-3 border flex items-center justify-between gap-gutter-sm ${
                  active
                    ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high border-light-primary dark:border-dark-primary'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${COLOR_STYLES[c].bg}`} />
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                    {playerLabel}
                  </span>
                </div>
                <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {finished}/4 Home
                </span>
              </li>
            );
          })}
        </ol>

        <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
          {!isMultiplayer && (
            <button
              type="button"
              onClick={handlePlayAgainSolo}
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
