import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SCRAMBLE_WORDS } from '../../games/boardGamesEngine.ts';
import { soundEngine } from '../../utils/sound.ts';

interface WordScrambleGameProps {
  onRecordResult: (gameTitle: string, score: number, won: boolean, coinsEarned: number) => void;
  onExit: () => void;
}

function scrambleLetters(word: string): string[] {
  const chars = word.split('');
  for (let attempt = 0; attempt < 10; attempt++) {
    const shuffled = [...chars].sort(() => Math.random() - 0.5);
    if (shuffled.join('') !== word) return shuffled;
  }
  return chars.reverse();
}

export const WordScrambleGame: React.FC<WordScrambleGameProps> = ({ onRecordResult, onExit }) => {
  const [deck, setDeck] = useState(() => [...SCRAMBLE_WORDS].sort(() => Math.random() - 0.5));
  const [index, setIndex] = useState(0);
  const [guess, setGuess] = useState('');
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [solved, setSolved] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const recordedRef = useRef(false);

  const current = deck[index % deck.length];
  const scrambled = useMemo(() => scrambleLetters(current.word), [current.word]);
  const finished = timeLeft <= 0;

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [finished]);

  useEffect(() => {
    if (finished && !recordedRef.current) {
      recordedRef.current = true;
      const won = solved >= 3;
      const coins = Math.max(25, Math.round(score / 4));
      if (won) soundEngine.playVictory();
      else soundEngine.playLockIn();
      onRecordResult('Word Scramble Sprint', score, won, coins);
    }
  }, [finished, solved, score, onRecordResult]);

  const advanceWord = () => {
    setGuess('');
    setIndex((i) => i + 1);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (finished) return;
    const normalized = guess.trim().toUpperCase();
    if (!normalized) return;

    if (normalized === current.word) {
      const nextStreak = streak + 1;
      const pts = 80 + nextStreak * 20;
      setScore((s) => s + pts);
      setSolved((c) => c + 1);
      setStreak(nextStreak);
      setFeedback(`Correct! ${current.word} (+${pts} pts)`);
      soundEngine.playCorrect();
      advanceWord();
    } else {
      setStreak(0);
      setFeedback('Not quite — try again or skip.');
      soundEngine.playWrong();
    }
  };

  const handleSkip = () => {
    if (finished) return;
    setStreak(0);
    setFeedback(`Skipped — word was ${current.word}`);
    advanceWord();
  };

  const handleRestart = () => {
    recordedRef.current = false;
    setDeck([...SCRAMBLE_WORDS].sort(() => Math.random() - 0.5));
    setIndex(0);
    setGuess('');
    setTimeLeft(60);
    setScore(0);
    setSolved(0);
    setStreak(0);
    setFeedback(null);
  };

  return (
    <main className="flex-1 max-w-5xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      <section className="lg:col-span-8 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant border-b-2 p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-md">
          <span className="rounded-full px-3 py-1 bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-sm uppercase text-light-primary dark:text-dark-primary">
            Word Scramble Sprint · 60s Blitz
          </span>
          <div className="flex items-center gap-gutter-xs">
            <span className="material-symbols-outlined text-[20px] text-light-secondary dark:text-dark-secondary">
              timer
            </span>
            <span className="font-mono text-mono-lg text-light-secondary dark:text-dark-secondary tabular-nums">
              {timeLeft}s
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <p className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Clue: {current.hint}
          </p>
          <div className="flex flex-wrap gap-gutter-sm py-2">
            {scrambled.map((letter, idx) => (
              <button
                key={`${index}-${idx}`}
                type="button"
                disabled={finished}
                onClick={() => {
                  soundEngine.playTick();
                  setGuess((g) => g + letter);
                }}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant border-b-2 font-mono text-mono-lg text-light-on-surface dark:text-dark-on-surface flex items-center justify-center hover:border-light-primary dark:hover:border-dark-primary active:translate-y-0.5"
              >
                {letter}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-gutter-sm">
          <input
            type="text"
            value={guess}
            disabled={finished}
            onChange={(e) => setGuess(e.target.value.toUpperCase())}
            placeholder="Type or tap letters..."
            className="flex-1 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-3 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tracking-widest uppercase focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
          />
          <button
            type="submit"
            disabled={finished}
            className="rounded-full px-gutter-lg py-3 bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-b-2 border-light-on-primary-container dark:border-dark-on-primary-container font-label text-label-lg hover:brightness-105 disabled:opacity-50"
          >
            Submit Word
          </button>
          <button
            type="button"
            disabled={finished}
            onClick={handleSkip}
            className="rounded-full px-gutter-md py-3 bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg disabled:opacity-50"
          >
            Skip
          </button>
        </form>

        {feedback && (
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
            {feedback}
          </div>
        )}
      </section>

      <aside className="lg:col-span-4 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
          Sprint Scoreboard
        </h2>

        <div className="grid grid-cols-3 gap-gutter-sm">
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Score
            </span>
            <p className="font-mono text-title-lg text-light-primary dark:text-dark-primary tabular-nums">
              {score}
            </p>
          </div>
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Solved
            </span>
            <p className="font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {solved}
            </p>
          </div>
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Streak
            </span>
            <p className="font-mono text-title-lg text-light-secondary dark:text-dark-secondary tabular-nums">
              {streak}x
            </p>
          </div>
        </div>

        {finished && (
          <div className="rounded-md bg-success text-on-success p-gutter-md font-label text-label-lg">
            Time&apos;s up! {solved} words solved for {score} pts.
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
