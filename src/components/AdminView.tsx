import React, { useCallback, useEffect, useState } from 'react';
import type { AdminPlayerRow } from '../types.ts';

interface AdminViewProps {
  authToken: string | null;
}

function formatLastActive(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 30) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export const AdminView: React.FC<AdminViewProps> = ({ authToken }) => {
  const [players, setPlayers] = useState<AdminPlayerRow[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(
    async (revealPhones: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const headers: Record<string, string> = {};
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`;
        }
        const res = await fetch(`/api/admin/users?reveal=${revealPhones ? 'true' : 'false'}`, {
          headers,
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Failed to load SQLite player records.');
          return;
        }
        setPlayers(data.players || []);
      } catch {
        setError('Network error while loading admin records.');
      } finally {
        setLoading(false);
      }
    },
    [authToken]
  );

  useEffect(() => {
    loadUsers(revealed);
  }, [loadUsers, revealed]);

  const handleToggleReveal = () => {
    setRevealed((prev) => !prev);
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
      {/* Admin Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Registered Players &amp; Telemetry
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Verified mobile accounts stored in SQLite. Phone numbers are masked by default for regular users.
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleReveal}
          className="inline-flex items-center gap-gutter-sm rounded-full px-gutter-md py-2.5 bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">
            {revealed ? 'visibility_off' : 'visibility'}
          </span>
          <span>{revealed ? 'Mask Phone Numbers' : 'Reveal Phone Numbers'}</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-md py-3 font-body text-body-md"
        >
          {error}
        </div>
      )}

      {/* Registered Users Table */}
      <div className="w-full overflow-x-auto rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container">
        <table className="w-full text-left border-collapse">
          <thead className="bg-light-surface-container-high dark:bg-dark-surface-container-high border-b border-light-outline-variant dark:border-dark-outline-variant">
            <tr>
              <th
                scope="col"
                className="px-gutter-md py-3.5 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Player
              </th>
              <th
                scope="col"
                className="px-gutter-md py-3.5 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Username
              </th>
              <th
                scope="col"
                className="px-gutter-md py-3.5 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Verified Phone
              </th>
              <th
                scope="col"
                className="px-gutter-md py-3.5 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Status
              </th>
              <th
                scope="col"
                className="px-gutter-md py-3.5 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant text-right"
              >
                Matches
              </th>
              <th
                scope="col"
                className="px-gutter-md py-3.5 font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant text-right"
              >
                Last Active
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {loading && players.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-gutter-md py-6 text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Loading SQLite accounts...
                </td>
              </tr>
            ) : players.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-gutter-md py-6 text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  No verified mobile accounts found.
                </td>
              </tr>
            ) : (
              players.map((row) => {
                const badgeClass =
                  row.status === 'In Lobby'
                    ? 'bg-success text-on-success'
                    : row.status === 'In Match'
                      ? 'bg-warning text-on-warning'
                      : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface-variant dark:text-dark-on-surface-variant';

                return (
                  <tr
                    key={row.id}
                    className="hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
                  >
                    <td className="px-gutter-md py-3.5 font-title text-title-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                      {row.name}
                    </td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                      @{row.username}
                    </td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums whitespace-nowrap">
                      {revealed && row.phone ? row.phone : row.maskedPhone}
                    </td>
                    <td className="px-gutter-md py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-label text-label-sm uppercase ${badgeClass}`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="px-gutter-md py-3.5 font-mono text-mono-md text-right tabular-nums">
                      {row.games}
                    </td>
                    <td className="px-gutter-md py-3.5 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-right whitespace-nowrap">
                      {formatLastActive(row.lastActiveAt)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
};
