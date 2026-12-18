import React, { useEffect, useRef, useState } from 'react';
import { MEMORY_SYMBOLS } from '../../games/boardGamesEngine.ts';
import { soundEngine } from '../../utils/sound.ts';

interface MemoryCard {
  uid: number;
  symbolId: string;
  icon: string;
  label: string;
  matched: boolean;
}

interface MemoryGameProps {
  onRecordResult: (gameTitle: string, score: number, won: boolean, coinsEarned: number) => void;
  onExit: () => void;
}

function buildDeck(): MemoryCard[] {
  const doubled = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS].map((item, idx) => ({
    uid: idx,
    symbolId: item.id,
    icon: item.icon,
    label: item.label,
    matched: false,
  }));
  return doubled.sort(() => Math.random() - 0.5);
}

export const MemoryGame: React.FC<MemoryGameProps> = ({ onRecordResult, onExit }) => {
  const [cards, setCards] = useState<MemoryCard[]>(() => buildDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const recordedRef = useRef(false);

  const matchedPairs = cards.filter((c) => c.matched).length / 2;

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [finished]);

  useEffect(() => {
    if (matchedPairs === MEMORY_SYMBOLS.length && !recordedRef.current) {
      recordedRef.current = true;
      setFinished(true);
      soundEngine.playVictory();
      const efficiencyBonus = Math.max(0, (24 - moves) * 15);
      const timeBonus = Math.max(0, (90 - elapsed) * 3);
      const score = 200 + efficiencyBonus + timeBonus;
      const coins = Math.max(60, Math.round(score / 3));
      onRecordResult('Memory Flip Duel', score, true, coins);
    }
  }, [matchedPairs, moves, elapsed, onRecordResult]);

  const handleCardClick = (uid: number) => {
    if (busy || finished) return;
    const card = cards.find((c) => c.uid === uid);
    if (!card || card.matched || flipped.includes(uid)) return;

    soundEngine.playTick();
    const nextFlipped = [...flipped, uid];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      setBusy(true);
      const [firstUid, secondUid] = nextFlipped;
      const c1 = cards.find((c) => c.uid === firstUid)!;
      const c2 = cards.find((c) => c.uid === secondUid)!;

      if (c1.symbolId === c2.symbolId) {
        soundEngine.playCorrect();
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c) => (c.uid === firstUid || c.uid === secondUid ? { ...c, matched: true } : c))
          );
          setFlipped([]);
          setBusy(false);
        }, 280);
      } else {
        setTimeout(() => {
          setFlipped([]);
          setBusy(false);
        }, 650);
      }
    }
  };

  const handleRestart = () => {
    recordedRef.current = false;
    setFinished(false);
    setMoves(0);
    setElapsed(0);
    setFlipped([]);
    setBusy(false);
    setCards(buildDeck());
  };

  return (
    <main className="flex-1 max-w-5xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      <section className="lg:col-span-8 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant border-b-2 p-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <span className="rounded-full px-3 py-1 bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
            Memory Flip Duel · 4×4 Grid
          </span>
          <span className="font-mono text-mono-md text-light-secondary dark:text-dark-secondary tabular-nums">
            {matchedPairs}/{MEMORY_SYMBOLS.length} Pairs
          </span>
        </div>

        <div className="w-full max-w-[460px] mx-auto grid grid-cols-4 gap-gutter-sm sm:gap-gutter-md">
          {cards.map((card) => {
            const isOpen = card.matched || flipped.includes(card.uid);
            return (
              <button
                key={card.uid}
                type="button"
                disabled={isOpen || busy}
                onClick={() => handleCardClick(card.uid)}
                aria-label={isOpen ? card.label : 'Hidden memory tile'}
                className={`aspect-square rounded-lg border-2 border-b-4 flex flex-col items-center justify-center gap-1 transition-all duration-150 ${
                  card.matched
                    ? 'bg-success/20 border-success text-success'
                    : isOpen
                      ? 'bg-light-primary dark:bg-dark-primary border-light-on-primary-container dark:border-dark-on-primary-container text-light-on-primary dark:text-dark-on-primary'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                <span className="material-symbols-outlined text-[30px]">
                  {isOpen ? card.icon : 'help'}
                </span>
                {isOpen && (
                  <span className="font-label text-[11px] uppercase">{card.label}</span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <aside className="lg:col-span-4 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
          Speed Metrics
        </h2>

        <div className="grid grid-cols-2 gap-gutter-sm">
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Moves
            </span>
            <p className="font-mono text-mono-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {moves}
            </p>
          </div>
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Time
            </span>
            <p className="font-mono text-mono-lg text-light-secondary dark:text-dark-secondary tabular-nums">
              {elapsed}s
            </p>
          </div>
        </div>

        {finished && (
          <div className="rounded-md bg-success text-on-success p-gutter-md font-label text-label-lg">
            All 8 pairs matched in {moves} moves! Coins awarded.
          </div>
        )}

        <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
          <button
            type="button"
            onClick={handleRestart}
            className="w-full rounded-full px-gutter-lg py-3 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container font-label text-label-lg hover:brightness-105"
          >
            Play Again
          </button>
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
