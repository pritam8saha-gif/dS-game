import React, { useState } from 'react';
import { GAME_CATALOG } from '../games/catalog.ts';
import type { GameId, LobbySnapshot, PlayerProfile, RoomGameType } from '../types.ts';

interface LobbyViewProps {
  user: PlayerProfile;
  snapshot: LobbySnapshot | null;
  roomError: string | null;
  onQuickJoin: (gameType?: RoomGameType) => void;
  onCreatePrivateRoom: (gameType?: RoomGameType) => void;
  onJoinRoomCode: (code: string) => void;
  onPlaySoloGame: (gameId: Exclude<GameId, 'trivia'>) => void;
  onInspectPlayer: (player: PlayerProfile) => void;
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const AVATAR_BG: Record<string, string> = {
  local_fire_department:
    'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container',
  rocket_launch:
    'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container',
  psychology:
    'bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container',
  swords:
    'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface',
  smart_toy:
    'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary',
};

export const LobbyView: React.FC<LobbyViewProps> = ({
  user,
  snapshot,
  roomError,
  onQuickJoin,
  onCreatePrivateRoom,
  onJoinRoomCode,
  onPlaySoloGame,
  onInspectPlayer,
}) => {
  const [roomCodeInput, setRoomCodeInput] = useState('');

  const players = snapshot?.players ?? [];
  const events = snapshot?.events ?? [];
  const totalOnline = snapshot?.totalOnline ?? players.length;
  const activeInMatches = snapshot?.activeInMatches ?? 0;

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCodeInput.trim()) return;
    onJoinRoomCode(roomCodeInput.trim());
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
      {/* Live Telemetry Bar */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md" aria-label="Live server telemetry">
        <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Total Online Players
            </span>
            <span className="font-mono text-mono-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {totalOnline}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 bg-success text-on-success font-label text-label-sm uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-on-success" />
            <span>Live</span>
          </span>
        </article>

        <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Active in Matches
            </span>
            <span className="font-mono text-mono-lg text-light-secondary dark:text-dark-secondary tabular-nums">
              {activeInMatches}
            </span>
          </div>
          <span className="material-symbols-outlined text-[28px] text-light-secondary dark:text-dark-secondary">
            swords
          </span>
        </article>

        <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Your Coins
            </span>
            <span className="font-mono text-mono-lg text-light-primary dark:text-dark-primary tabular-nums">
              {user.coins.toLocaleString()}
            </span>
          </div>
          <span className="material-symbols-outlined text-[28px] text-light-primary dark:text-dark-primary">
            stars
          </span>
        </article>
      </section>

      {/* 2-Column Asymmetric Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Column (7 cols): Hero + Game Arcade + System Broadcasts */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
          {/* Hero Match Entry Card */}
          <article className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant border-b-2 p-gutter-lg flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
                Multi-Game Real-Time Arena
              </span>
              <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                Ready for the next clash?
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
                Jump into 8-round Trivia, Ludo Arena, Chess Clash, Connect 4, and arcade blitzes solo vs bots or with friends using a 4-digit room code.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-md">
              <button
                type="button"
                onClick={() => onQuickJoin('trivia')}
                className="inline-flex items-center justify-center gap-gutter-sm rounded-full px-gutter-lg py-3.5 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container font-label text-label-lg transition-transform duration-state-change hover:brightness-105 active:translate-y-0.5 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  bolt
                </span>
                <span>Quick Join Match</span>
              </button>

              <button
                type="button"
                onClick={() => onCreatePrivateRoom('trivia')}
                className="inline-flex items-center justify-center gap-gutter-sm rounded-full px-gutter-lg py-3.5 bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant border-b-2 font-label text-label-lg transition-transform duration-state-change hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest active:translate-y-0.5 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  add_circle
                </span>
                <span>Create Private Room</span>
              </button>
            </div>

            {/* Join by 4-Digit Code */}
            <form
              onSubmit={handleJoinSubmit}
              className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm">
                <label className="flex-1 flex items-center gap-gutter-sm">
                  <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                    Room Code
                  </span>
                  <input
                    type="text"
                    maxLength={4}
                    value={roomCodeInput}
                    onChange={(e) => setRoomCodeInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="7492"
                    inputMode="numeric"
                    className="w-full sm:w-36 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-2.5 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tracking-widest uppercase placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
                  />
                </label>
                <button
                  type="submit"
                  className="rounded-full px-gutter-lg py-2.5 bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-lg hover:brightness-105 transition-transform active:translate-y-0.5 whitespace-nowrap"
                >
                  Join Room
                </button>
              </div>
              {roomError && (
                <p role="alert" className="font-body text-label-sm text-light-error dark:text-dark-error">
                  {roomError}
                </p>
              )}
            </form>
          </article>

          {/* Game Arcade Directory */}
          <section className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Game Arcade
                </h2>
                <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Play instantly vs Smart Bots or host a live multiplayer room
                </p>
              </div>
              <span className="font-mono text-mono-md text-light-primary dark:text-dark-primary tabular-nums">
                {GAME_CATALOG.length} games
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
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

                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    {game.supportsSolo ? (
                      <button
                        type="button"
                        onClick={() => onPlaySoloGame(game.id as Exclude<GameId, 'trivia'>)}
                        className="flex-1 rounded-full px-3 py-2 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:brightness-105 whitespace-nowrap"
                      >
                        {game.roomType ? 'Play vs Bot' : 'Play Solo'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onQuickJoin('trivia')}
                        className="flex-1 rounded-full px-3 py-2 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:brightness-105 whitespace-nowrap"
                      >
                        Quick Join
                      </button>
                    )}

                    {game.roomType && (
                      <button
                        type="button"
                        onClick={() => onCreatePrivateRoom(game.roomType!)}
                        className="rounded-full px-3 py-2 bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary dark:hover:border-dark-primary whitespace-nowrap"
                      >
                        Host Room
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Broadcast System Events Feed */}
          <section className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Live System Events
              </h2>
              <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Socket.io
              </span>
            </div>
            <ul className="flex flex-col gap-gutter-sm">
              {events.map((ev) => {
                const iconColor =
                  ev.tone === 'success'
                    ? 'text-success'
                    : ev.tone === 'secondary'
                      ? 'text-light-secondary dark:text-dark-secondary'
                      : 'text-light-primary dark:text-dark-primary';
                return (
                  <li
                    key={ev.id}
                    className="flex items-center justify-between gap-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low px-gutter-md py-2.5 border border-light-outline-variant dark:border-dark-outline-variant"
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span className={`material-symbols-outlined text-[18px] shrink-0 ${iconColor}`}>
                        {ev.icon}
                      </span>
                      <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {ev.message}
                      </span>
                    </div>
                    <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap shrink-0">
                      {formatRelativeTime(ev.createdAt)}
                    </span>
                  </li>
                );
              })}
              {events.length === 0 && (
                <li className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low px-gutter-md py-3 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Waiting for live arena events...
                </li>
              )}
            </ul>
          </section>
        </div>

        {/* Right Column (5 cols): Who Is Playing Live Roster */}
        <aside className="lg:col-span-5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Who is Playing
              </h2>
              <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Click any player to inspect full stats
              </p>
            </div>
            <span className="shrink-0 whitespace-nowrap inline-flex items-center justify-center rounded-full px-2.5 py-0.5 bg-light-primary/10 dark:bg-dark-primary/10 text-light-primary dark:text-dark-primary border border-light-primary/30 dark:border-dark-primary/30 font-mono text-label-sm tabular-nums">
              {players.length} online
            </span>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {players.map((player) => {
              const wr = player.games > 0 ? Math.round((player.wins / player.games) * 100) : 0;
              const isMatch = player.status === 'In Match';
              return (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => onInspectPlayer(player)}
                  className="w-full text-left rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-3 flex items-center justify-between gap-gutter-sm hover:border-light-primary dark:hover:border-dark-primary transition-colors"
                >
                  <div className="flex items-center gap-gutter-sm min-w-0 flex-1">
                    <span
                      className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${AVATAR_BG[player.avatar] || AVATAR_BG.smart_toy}`}
                    >
                      <span className="material-symbols-outlined text-[20px]">{player.avatar}</span>
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {player.name}
                        {player.id === user.id ? ' (You)' : ''}
                      </span>
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate tabular-nums">
                        @{player.username} · {wr}% WR
                      </span>
                    </div>
                  </div>
                  <span
                    role="status"
                    className={
                      isMatch
                        ? 'shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 bg-warning text-on-warning font-label text-label-sm uppercase'
                        : 'shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 bg-success text-on-success font-label text-label-sm uppercase'
                    }
                  >
                    <span
                      className={
                        isMatch
                          ? 'w-1.5 h-1.5 rounded-full bg-on-warning'
                          : 'w-1.5 h-1.5 rounded-full bg-on-success'
                      }
                    />
                    <span>{player.status}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </main>
  );
};
