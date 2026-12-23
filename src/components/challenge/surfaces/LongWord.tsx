"use client";

import { useEffect, useState } from "react";
import { WORD_LIST_URL, wordProblem, wordSet } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";

/**
 * The Long Word. Keep trying for as long as you like and send the best one in.
 *
 * The word list is a file of its own rather than part of the app, because it is
 * a megabyte that only this screen needs. Once it is here the rest works with no
 * signal.
 */
export function LongWord({
  grid,
  least,
  onDone,
}: {
  grid: string[];
  least: number;
  onDone: (result: SurfaceResult) => void;
}) {
  const [list, setList] = useState<ReadonlySet<string> | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [path, setPath] = useState<number[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  // Fetch on open. State is set from what comes back, never synchronously here.
  useEffect(() => {
    let stopped = false;
    fetch(WORD_LIST_URL)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error("no list"))))
      .then((text) => {
        if (!stopped) setList(wordSet(text));
      })
      .catch(() => {
        if (!stopped) setFailed(true);
      });
    return () => {
      stopped = true;
    };
  }, [tries]);

  const word = path.map((i) => grid[i]).join("");
  const best = found.reduce((a, b) => (b.length > a.length ? b : a), "");

  function change(next: number[]) {
    setPath(next);
    setProblem(null);
  }

  function tryIt() {
    if (!list) return;
    const why = found.includes(word) ? "You have that one." : wordProblem(word, grid, least, list);
    setProblem(why);
    if (why) return;
    setFound([...found, word]);
    setPath([]);
  }

  if (failed) {
    return (
      <div className="rounded-2xl border border-edge bg-night-2 p-6 text-center">
        <p className="text-txt">The word list did not come through. Nothing has been used up.</p>
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setTries(tries + 1);
          }}
          className="mt-5 w-full rounded-full bg-fire py-3 font-semibold text-night"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex h-14 items-center justify-center rounded-2xl border border-edge bg-night-2 px-3">
        <span className="text-2xl tracking-[0.12em] text-sand" aria-live="polite">
          {word || <span className="text-base tracking-normal text-mute">Tap letters to build a word</span>}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2">
        {grid.map((letter, i) => {
          const used = path.includes(i);
          return (
            <button
              key={i}
              type="button"
              disabled={used}
              onClick={() => change([...path, i])}
              className={`flex h-16 items-center justify-center rounded-xl border text-2xl font-semibold transition ${
                used ? "border-gold/50 bg-gold/10 text-mute" : "border-edge bg-night-2 text-sand active:scale-95"
              }`}
            >
              {letter}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={path.length === 0}
          onClick={() => change(path.slice(0, -1))}
          className="flex-1 rounded-full border border-edge py-3 text-sm text-txt disabled:opacity-40"
        >
          Back one
        </button>
        <button
          type="button"
          disabled={path.length === 0}
          onClick={() => change([])}
          className="flex-1 rounded-full border border-edge py-3 text-sm text-txt disabled:opacity-40"
        >
          Clear
        </button>
        <button
          type="button"
          disabled={path.length === 0 || !list}
          onClick={tryIt}
          className="flex-1 rounded-full border border-gold py-3 text-sm font-semibold text-gold disabled:opacity-40"
        >
          {list ? "Try it" : "Loading"}
        </button>
      </div>
      <p className={`mt-3 min-h-5 text-center text-sm ${problem ? "text-fire" : "text-mute"}`}>
        {problem ?? `Each letter once. ${least} letters at least. Only your best one counts.`}
      </p>

      {best ? (
        <div className="mt-4 rounded-2xl border border-gold/50 bg-gold/10 p-4 text-center">
          <p className="font-display text-3xl text-sand">{best}</p>
          <p className="mt-1 text-sm text-txt">
            Your best so far, at {best.length} letters.
            {found.length > 1 ? ` Out of ${found.length} words.` : ""}
          </p>
        </div>
      ) : null}

      <button
        type="button"
        disabled={!best}
        onClick={() => onDone({ score: best.length, word: best })}
        className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-40"
      >
        {best ? `Send in ${best}` : "Find a word to send in"}
      </button>
      {best ? (
        <>
          <button
            type="button"
            onClick={() => {
              change([]);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="mt-3 w-full rounded-full border border-gold py-4 font-semibold text-gold"
          >
            Try another word
          </button>
          <p className="mt-3 text-center text-sm text-mute">
            Look for as long as you like. Once you send one in, that is your go.
          </p>
        </>
      ) : null}
    </div>
  );
}
