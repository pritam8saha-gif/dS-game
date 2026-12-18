import React from 'react';
import type { PlayerProfile } from '../types.ts';

export type AppView = 'lobby' | 'arena' | 'admin';

interface AppHeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  user: PlayerProfile;
  roomCode: string | null;
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenSelfProfile: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  currentView,
  onNavigate,
  user,
  roomCode,
  soundOn,
  onToggleSound,
  onOpenSelfProfile,
}) => {
  const navClass = (view: AppView) =>
    currentView === view
      ? 'rounded-full px-3.5 py-1.5 bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-lg whitespace-nowrap shrink-0'
      : 'rounded-full px-3.5 py-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface font-label text-label-lg whitespace-nowrap shrink-0 transition-colors';

  return (
    <header className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low">
      <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-3 flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-lg">
          <button
            type="button"
            onClick={() => onNavigate('lobby')}
            className="flex items-center gap-gutter-sm text-left whitespace-nowrap shrink-0"
          >
            <div className="w-9 h-9 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container">
              <span
                className="material-symbols-outlined text-[20px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                bolt
              </span>
            </div>
            <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
              Guess &amp; Clash
            </span>
          </button>

          <nav className="flex items-center gap-gutter-xs" aria-label="Main navigation">
            <button type="button" onClick={() => onNavigate('lobby')} className={navClass('lobby')}>
              Lobby
            </button>
            <button type="button" onClick={() => onNavigate('arena')} className={navClass('arena')}>
              Arena
            </button>
            <button type="button" onClick={() => onNavigate('admin')} className={navClass('admin')}>
              /admin
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-gutter-sm shrink-0">
          {currentView === 'arena' && roomCode && (
            <span className="rounded-full px-3 py-1 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-secondary dark:text-dark-secondary tabular-nums whitespace-nowrap">
              ROOM #{roomCode}
            </span>
          )}

          {currentView === 'admin' && (
            <span className="hidden sm:inline-flex shrink-0 whitespace-nowrap rounded-full px-3 py-1 bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm uppercase">
              Developer View
            </span>
          )}

          {currentView !== 'admin' && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label="Toggle sound effects"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest"
            >
              <span className="material-symbols-outlined text-[20px]">
                {soundOn ? 'volume_up' : 'volume_off'}
              </span>
            </button>
          )}

          {currentView === 'lobby' && (
            <button
              type="button"
              onClick={onOpenSelfProfile}
              className="flex items-center gap-gutter-sm rounded-full pl-1.5 pr-3.5 py-1 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary transition-colors whitespace-nowrap"
            >
              <span className="w-7 h-7 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[16px]">{user.avatar}</span>
              </span>
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                @{user.username}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
