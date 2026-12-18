import React from 'react';
import type { PlayerProfile } from '../types.ts';

interface PlayerProfileModalProps {
  player: PlayerProfile | null;
  isCurrentUser: boolean;
  onClose: () => void;
  onLogout?: () => void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  player,
  isCurrentUser,
  onClose,
  onLogout,
}) => {
  if (!player) return null;

  const winRate = player.games > 0 ? ((player.wins / player.games) * 100).toFixed(1) : '0.0';
  const joinedLabel = new Date(player.joinedAt).toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });

  const statusTone =
    player.status === 'In Lobby'
      ? 'text-success'
      : player.status === 'In Match'
        ? 'text-warning'
        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-black/75"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-name"
        className="w-full max-w-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant border-b-2 p-gutter-lg flex flex-col gap-gutter-lg"
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <div className="w-14 h-14 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[28px]">{player.avatar}</span>
            </div>
            <div className="flex flex-col min-w-0">
              <h3
                id="modal-name"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate"
              >
                {player.name}
              </h3>
              <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                @{player.username}
              </span>
              {(player.city || player.age) && (
                <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {[player.city, player.age ? `${player.age} yrs` : null].filter(Boolean).join(' · ')}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close player profile"
            className="w-9 h-9 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-gutter-sm">
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Games
            </span>
            <p className="font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {player.games}
            </p>
          </div>
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Wins / Losses
            </span>
            <p className="font-mono text-title-lg text-success tabular-nums">
              {player.wins} / {player.losses}
            </p>
          </div>
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Win Rate
            </span>
            <p className="font-mono text-title-lg text-light-primary dark:text-dark-primary tabular-nums">
              {winRate}%
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-gutter-sm">
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Highest Score
            </span>
            <p className="font-mono text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {player.highestScore.toLocaleString()} pts
            </p>
          </div>
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Coins / Points
            </span>
            <p className="font-mono text-title-md text-light-secondary dark:text-dark-secondary tabular-nums">
              {player.coins.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex items-center gap-gutter-sm">
            <span className={`font-label text-label-sm uppercase ${statusTone}`}>{player.status}</span>
            <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              · Joined {joinedLabel}
            </span>
          </div>
          {isCurrentUser && onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="rounded-full px-3 py-1.5 bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm hover:brightness-105 transition-all"
            >
              Sign Out
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
