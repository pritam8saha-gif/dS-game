import React, { useEffect, useRef, useState } from 'react';
import { GAME_CATALOG } from '../games/catalog.ts';
import type { GameId, PlayerProfile, RoomGameType, RoomState } from '../types.ts';
import { soundEngine } from '../utils/sound.ts';
import { ChessGame } from './games/ChessGame.tsx';
import { Connect4Game } from './games/Connect4Game.tsx';
import { LudoGame } from './games/LudoGame.tsx';
import { MemoryGame } from './games/MemoryGame.tsx';
import { TicTacToeGame } from './games/TicTacToeGame.tsx';
import { WordScrambleGame } from './games/WordScrambleGame.tsx';

interface ArenaViewProps {
  user: PlayerProfile;
  room: RoomState | null;
  soloGame: Exclude<GameId, 'trivia'> | null;
  roomError: string | null;
  onQuickJoin: (gameType?: RoomGameType) => void;
  onCreatePrivateRoom: (gameType?: RoomGameType) => void;
  onJoinRoomCode: (code: string) => void;
  onPlaySoloGame: (gameId: Exclude<GameId, 'trivia'>) => void;
  onExitSoloGame: () => void;
  onStartMatch: (code: string) => void;
  onSubmitAnswer: (code: string, optionIndex: number) => void;
  onMultiplayerAction: (code: string, action: Record<string, unknown>) => void;
  onPlayAgain: (code: string) => void;
  onLeaveRoom: (code: string) => void;
  onRecordSoloResult: (gameTitle: string, score: number, won: boolean, coinsEarned: number) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const ArenaView: React.FC<ArenaViewProps> = ({
  user,
  room,
  soloGame,
  roomError,
  onQuickJoin,
  onCreatePrivateRoom,
  onJoinRoomCode,
  onPlaySoloGame,
  onExitSoloGame,
  onStartMatch,
  onSubmitAnswer,
  onMultiplayerAction,
  onPlayAgain,
  onLeaveRoom,
  onRecordSoloResult,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const lastPhaseRef = useRef<string | null>(null);
  const lastRoundRef = useRef<number>(0);

  useEffect(() => {
    if (!room) {
      setSelectedIdx(null);
      lastPhaseRef.current = null;
      lastRoundRef.current = 0;
      return;
    }

    if (room.round !== lastRoundRef.current && room.phase === 'QUESTION') {
      setSelectedIdx(null);
      lastRoundRef.current = room.round;
    }

    if (room.phase === 'REVEAL' && lastPhaseRef.current === 'QUESTION') {
      const me = room.players.find((p) => p.id === user.id);
      if (me?.lastCorrect === true) {
        soundEngine.playCorrect();
      } else if (me?.lastCorrect === false || !me?.answeredRound) {
        soundEngine.playWrong();
      }
    }

    if (room.phase === 'FINISHED' && lastPhaseRef.current !== 'FINISHED') {
      soundEngine.playVictory();
    }

    if (room.phase === 'QUESTION' && room.timeLeft > 0 && room.timeLeft <= 3) {
      soundEngine.playTick();
    }

    lastPhaseRef.current = room.phase;
  }, [room, user.id]);

  // Render active solo/vs-Bot game if selected
  if (!room && soloGame) {
    if (soloGame === 'chess') {
      return (
        <ChessGame
          user={user}
          room={null}
          onRecordResult={onRecordSoloResult}
          onExit={onExitSoloGame}
        />
      );
    }
    if (soloGame === 'ludo') {
      return (
        <LudoGame
          user={user}
          room={null}
          onRecordResult={onRecordSoloResult}
          onExit={onExitSoloGame}
        />
      );
    }
    if (soloGame === 'connect4') {
      return (
        <Connect4Game
          user={user}
          room={null}
          onRecordResult={onRecordSoloResult}
          onExit={onExitSoloGame}
        />
      );
    }
    if (soloGame === 'tictactoe') {
      return (
        <TicTacToeGame
          user={user}
          room={null}
          onRecordResult={onRecordSoloResult}
          onExit={onExitSoloGame}
        />
      );
    }
    if (soloGame === 'memory') {
      return <MemoryGame onRecordResult={onRecordSoloResult} onExit={onExitSoloGame} />;
    }
    if (soloGame === 'scramble') {
      return <WordScrambleGame onRecordResult={onRecordSoloResult} onExit={onExitSoloGame} />;
    }
  }

  // Render Arena Picker when no room or solo game is active
  if (!room) {
    return (
      <main className="flex-1 max-w-6xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
        <section className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant border-b-2 p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
              Battle Arena · 7 Games Available
            </span>
            <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Choose a game to enter the arena
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Play Ludo, Chess, Connect 4, Tic-Tac-Toe, Memory, or Word Scramble solo vs Smart Bots, or join a live room with friends.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            {GAME_CATALOG.map((game) => (
              <div
                key={game.id}
                className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex items-start gap-gutter-sm">
                  <span className="w-10 h-10 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px]">{game.icon}</span>
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {game.title}
                    </span>
                    <span className="font-mono text-[11px] text-light-secondary dark:text-dark-secondary">
                      {game.modeLabel}
                    </span>
                  </div>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {game.tagline}
                </p>
                <div className="flex items-center gap-gutter-xs">
                  {game.supportsSolo ? (
                    <button
                      type="button"
                      onClick={() => onPlaySoloGame(game.id as Exclude<GameId, 'trivia'>)}
                      className="flex-1 rounded-full px-3 py-2 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:brightness-105"
                    >
                      {game.roomType ? 'Play vs Bot' : 'Play Solo'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onQuickJoin('trivia')}
                      className="flex-1 rounded-full px-3 py-2 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:brightness-105"
                    >
                      Quick Join
                    </button>
                  )}
                  {game.roomType && (
                    <button
                      type="button"
                      onClick={() => onCreatePrivateRoom(game.roomType!)}
                      className="rounded-full px-3 py-2 bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
                    >
                      Host Room
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (joinCode.trim()) onJoinRoomCode(joinCode.trim());
            }}
            className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col sm:flex-row sm:items-center gap-gutter-sm"
          >
            <label className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                Join by Code
              </span>
              <input
                type="text"
                maxLength={4}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, ''))}
                placeholder="7492"
                inputMode="numeric"
                className="w-36 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-2.5 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tracking-widest focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>
            <button
              type="submit"
              className="rounded-full px-gutter-lg py-2.5 bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-lg hover:brightness-105"
            >
              Join Room
            </button>
          </form>

          {roomError && (
            <p role="alert" className="font-body text-label-sm text-light-error dark:text-dark-error">
              {roomError}
            </p>
          )}
        </section>
      </main>
    );
  }

  // Multiplayer Board Games when room is active & playing/finished
  if (room.gameType !== 'trivia' && (room.phase === 'PLAYING' || room.phase === 'FINISHED')) {
    const handleAction = (action: Record<string, unknown>) => onMultiplayerAction(room.code, action);
    if (room.gameType === 'chess') {
      return (
        <ChessGame
          user={user}
          room={room}
          onMultiplayerAction={handleAction}
          onRecordResult={onRecordSoloResult}
          onExit={() => onLeaveRoom(room.code)}
        />
      );
    }
    if (room.gameType === 'ludo') {
      return (
        <LudoGame
          user={user}
          room={room}
          onMultiplayerAction={handleAction}
          onRecordResult={onRecordSoloResult}
          onExit={() => onLeaveRoom(room.code)}
        />
      );
    }
    if (room.gameType === 'connect4') {
      return (
        <Connect4Game
          user={user}
          room={room}
          onMultiplayerAction={handleAction}
          onRecordResult={onRecordSoloResult}
          onExit={() => onLeaveRoom(room.code)}
        />
      );
    }
    if (room.gameType === 'tictactoe') {
      return (
        <TicTacToeGame
          user={user}
          room={room}
          onMultiplayerAction={handleAction}
          onRecordResult={onRecordSoloResult}
          onExit={() => onLeaveRoom(room.code)}
        />
      );
    }
  }

  const me = room.players.find((p) => p.id === user.id);
  const isHost = room.hostId === user.id;

  const handleSelectOption = (idx: number) => {
    if (room.phase !== 'QUESTION' || me?.answeredRound) return;
    setSelectedIdx(idx);
    soundEngine.playLockIn();
    onSubmitAnswer(room.code, idx);
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const progressPct = room.phase === 'QUESTION' ? Math.max(0, Math.min(100, (room.timeLeft / 15) * 100)) : 0;
  const gameTitle = GAME_CATALOG.find((g) => g.id === room.gameType)?.title ?? 'Arena Match';

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      {/* Left 8 cols */}
      <section className="lg:col-span-8 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant border-b-2 p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg">
        {room.phase === 'WAITING' && (
          <div className="flex flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <span className="rounded-full px-3 py-1 bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-sm uppercase text-light-secondary dark:text-dark-secondary">
                {gameTitle} Staging · {room.players.length} Player{room.players.length === 1 ? '' : 's'} Ready
              </span>
              <button
                type="button"
                onClick={() => onLeaveRoom(room.code)}
                className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
              >
                Leave Room
              </button>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                Share Room #{room.code} with challengers
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Friends can join from the Lobby using code{' '}
                <span className="font-mono text-light-primary dark:text-dark-primary">{room.code}</span>.
                {room.gameType !== 'trivia' && room.players.length < 2
                  ? ' Waiting for at least 1 opponent to join before starting.'
                  : ''}
              </p>
            </div>

            {roomError && (
              <p role="alert" className="font-body text-label-sm text-light-error dark:text-dark-error">
                {roomError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-gutter-md">
              {isHost ? (
                <button
                  type="button"
                  onClick={() => onStartMatch(room.code)}
                  className="inline-flex items-center gap-gutter-sm rounded-full px-gutter-lg py-3.5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container font-label text-label-lg hover:brightness-105 transition-transform active:translate-y-0.5"
                >
                  <span className="material-symbols-outlined text-[20px]">play_arrow</span>
                  <span>Start {gameTitle}</span>
                </button>
              ) : (
                <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-3 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Waiting for host to start the match...
                </div>
              )}

              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-gutter-sm rounded-full px-gutter-lg py-3.5 bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:border-light-primary dark:hover:border-dark-primary"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {copied ? 'check' : 'content_copy'}
                </span>
                <span>{copied ? 'Code Copied' : `Copy #${room.code}`}</span>
              </button>
            </div>
          </div>
        )}

        {(room.phase === 'QUESTION' || room.phase === 'REVEAL') && room.question && (
          <>
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <span className="rounded-full px-3 py-1 bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
                    Round {room.round} of {room.totalRounds} · {room.question.category}
                  </span>
                </div>
                <div className="flex items-center gap-gutter-xs">
                  <span
                    className={`material-symbols-outlined text-[20px] ${
                      room.timeLeft <= 3 && room.phase === 'QUESTION'
                        ? 'text-light-error dark:text-dark-error'
                        : 'text-light-secondary dark:text-dark-secondary'
                    }`}
                  >
                    timer
                  </span>
                  <span
                    className={`font-mono text-mono-lg tabular-nums ${
                      room.timeLeft <= 3 && room.phase === 'QUESTION'
                        ? 'text-light-error dark:text-dark-error'
                        : 'text-light-secondary dark:text-dark-secondary'
                    }`}
                  >
                    {room.timeLeft}s
                  </span>
                </div>
              </div>

              <div className="w-full h-2 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    room.phase === 'REVEAL'
                      ? 'bg-success'
                      : room.timeLeft <= 3
                        ? 'bg-light-error dark:bg-dark-error'
                        : 'bg-light-primary dark:bg-dark-primary'
                  }`}
                  style={{ width: `${room.phase === 'REVEAL' ? 100 : progressPct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs py-gutter-sm">
              <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                {room.question.prompt}
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {room.phase === 'REVEAL' && room.explanation
                  ? room.explanation
                  : room.question.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              {room.question.options.map((option, idx) => {
                const isSelected = selectedIdx === idx;
                const isCorrectTile = room.correctIndex === idx;
                const locked = room.phase !== 'QUESTION' || Boolean(me?.answeredRound);

                let tileStyle =
                  'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary';
                let letterStyle =
                  'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface';
                let textStyle = 'text-light-on-surface dark:text-dark-on-surface';

                if (room.phase === 'REVEAL') {
                  if (isCorrectTile) {
                    tileStyle = 'bg-success border-success';
                    letterStyle = 'bg-on-success/20 text-on-success';
                    textStyle = 'text-on-success';
                  } else if (isSelected && !isCorrectTile) {
                    tileStyle =
                      'bg-light-error-container dark:bg-dark-error-container border-light-error dark:border-dark-error';
                    letterStyle =
                      'bg-light-on-error-container/15 dark:bg-dark-on-error-container/15 text-light-on-error-container dark:text-dark-on-error-container';
                    textStyle = 'text-light-on-error-container dark:text-dark-on-error-container';
                  }
                } else if (isSelected) {
                  tileStyle =
                    'bg-light-surface-container-high dark:bg-dark-surface-container-high border-light-primary dark:border-dark-primary ring-1 ring-light-primary dark:ring-dark-primary';
                  letterStyle =
                    'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary';
                }

                return (
                  <button
                    key={OPTION_LETTERS[idx]}
                    type="button"
                    disabled={locked}
                    onClick={() => handleSelectOption(idx)}
                    className={`text-left rounded-md border border-b-2 p-gutter-md flex items-center justify-between gap-gutter-md transition-colors duration-state-change disabled:cursor-default ${tileStyle}`}
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span
                        className={`w-8 h-8 rounded-sm font-mono text-mono-md flex items-center justify-center shrink-0 ${letterStyle}`}
                      >
                        {OPTION_LETTERS[idx]}
                      </span>
                      <span className={`font-title text-title-md truncate ${textStyle}`}>
                        {option}
                      </span>
                    </div>
                    {room.phase === 'REVEAL' && isCorrectTile && (
                      <span className="material-symbols-outlined text-[20px] text-on-success shrink-0">
                        check_circle
                      </span>
                    )}
                    {room.phase === 'REVEAL' && isSelected && !isCorrectTile && (
                      <span className="material-symbols-outlined text-[20px] text-light-on-error-container dark:text-dark-on-error-container shrink-0">
                        cancel
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {(me?.answeredRound || room.phase === 'REVEAL') && (
              <div
                className={
                  me?.lastCorrect === false || !me?.answeredRound
                    ? 'rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-md py-3 flex items-center justify-between gap-gutter-md'
                    : 'rounded-md bg-success text-on-success px-gutter-md py-3 flex items-center justify-between gap-gutter-md'
                }
              >
                <div className="flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-[20px]">
                    {me?.lastCorrect ? 'check_circle' : 'info'}
                  </span>
                  <span className="font-label text-label-lg">
                    {me?.lastCorrect
                      ? `Locked in! +${me.lastDelta} pts synced to leaderboard`
                      : me?.answeredRound
                        ? 'Answer locked in — +0 pts this round'
                        : 'Time expired — next round starting shortly'}
                  </span>
                </div>
                <span className="font-mono text-mono-md tabular-nums whitespace-nowrap">
                  {room.answeredCount}/{room.players.length} answered
                </span>
              </div>
            )}

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => onLeaveRoom(room.code)}
                className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
              >
                Exit Match
              </button>
            </div>
          </>
        )}

        {room.phase === 'FINISHED' && (
          <div className="flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 bg-success text-on-success font-label text-label-sm uppercase">
                <span className="material-symbols-outlined text-[16px]">emoji_events</span>
                <span>Match Complete</span>
              </span>
              <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                {room.players[0]?.id === user.id
                  ? `Victory! You topped Room #${room.code}`
                  : `${room.players[0]?.name ?? 'Winner'} takes Room #${room.code}`}
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Final scores and coin rewards have been persisted to your SQLite player profile.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-md">
              <button
                type="button"
                onClick={() => onPlayAgain(room.code)}
                className="inline-flex items-center gap-gutter-sm rounded-full px-gutter-lg py-3.5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container font-label text-label-lg hover:brightness-105 transition-transform active:translate-y-0.5"
              >
                <span className="material-symbols-outlined text-[20px]">replay</span>
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={() => onLeaveRoom(room.code)}
                className="inline-flex items-center gap-gutter-sm rounded-full px-gutter-lg py-3.5 bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest"
              >
                <span>Return to Lobby</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Right 4 cols: Live Match Leaderboard */}
      <aside className="lg:col-span-4 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
            Live Leaderboard
          </h2>
          <span className="font-label text-label-sm text-light-primary dark:text-dark-primary uppercase">
            Real-Time
          </span>
        </div>

        <ol className="flex flex-col gap-gutter-sm">
          {room.players.map((p, idx) => {
            const isLeader = idx === 0;
            const isMe = p.id === user.id;
            return (
              <li
                key={p.id}
                className={
                  isLeader
                    ? 'rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-primary dark:border-dark-primary p-3 flex items-center justify-between gap-gutter-sm'
                    : 'rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-3 flex items-center justify-between gap-gutter-sm'
                }
              >
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <span
                    className={
                      isLeader
                        ? 'font-mono text-mono-md text-light-primary dark:text-dark-primary tabular-nums'
                        : 'font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums'
                    }
                  >
                    #{idx + 1}
                  </span>
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                    {p.name}
                    {isMe ? ' (You)' : ''}
                  </span>
                </div>
                <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums whitespace-nowrap">
                  {p.score} pts
                </span>
              </li>
            );
          })}
        </ol>
      </aside>
    </main>
  );
};
