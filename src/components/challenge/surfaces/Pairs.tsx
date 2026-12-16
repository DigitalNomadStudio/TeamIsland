"use client";

import { useEffect, useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { pairsScore, type PairSymbol } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

/** Named as well as drawn, so nobody has to tell two small pictures apart to play. */
const LOOK: Record<PairSymbol, string> = {
  torch: "🔥",
  shell: "🐚",
  leaf: "🍃",
  stone: "🪨",
  rope: "🪢",
  drum: "🥁",
  fish: "🐟",
  moon: "🌙",
  crab: "🦀",
  palm: "🌴",
};

/** How long a pair that does not match stays up. */
const LOOK_MS = 800;

/**
 * Pairs in the Sand. Everybody gets the same board, from the instance's seed.
 * The clock starts on the first flip, and every pair that does not match adds
 * to it, so turning tiles over at random is slower than remembering them.
 */
export function Pairs({
  board,
  missMs,
  onDone,
}: {
  board: PairSymbol[];
  missMs: number;
  onDone: (result: SurfaceResult) => void;
}) {
  const [up, setUp] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup only. Nothing sets state in the effect body.
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  function flip(i: number) {
    if (up.length === 2 || up.includes(i) || found.includes(i)) return;
    // The clock is read here, in a handler, and never in a render.
    if (startedAt.current === null) startedAt.current = nowMs();
    const next = [...up, i];
    if (next.length < 2) {
      setUp(next);
      return;
    }
    if (board[next[0]] === board[next[1]]) {
      const all = [...found, ...next];
      setFound(all);
      setUp([]);
      if (all.length === board.length) {
        setResult({ score: pairsScore(nowMs() - startedAt.current, misses, missMs), secondary: misses });
      }
      return;
    }
    setUp(next);
    setMisses((m) => m + 1);
    timer.current = setTimeout(() => setUp([]), LOOK_MS);
  }

  if (result) {
    return (
      <SurfaceDone heading={`${Math.round(result.score / 1000)} seconds`} tone="gold" onSubmit={() => onDone(result)}>
        {misses === 0
          ? "Not one wasted flip."
          : `That is with ${(misses * missMs) / 1000} seconds added for ${misses} ${misses === 1 ? "pair" : "pairs"} that did not match.`}
      </SurfaceDone>
    );
  }

  return (
    <div>
      <div className="flex items-baseline justify-between text-sm text-mute">
        <p>
          {found.length / 2} of {board.length / 2} pairs
        </p>
        <p>
          {misses} wasted, {missMs / 1000}s each
        </p>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {board.map((symbol, i) => {
          const shown = up.includes(i) || found.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => flip(i)}
              aria-label={shown ? symbol : `Tile ${i + 1}, face down`}
              className={`flex aspect-square flex-col items-center justify-center rounded-xl border transition ${
                found.includes(i)
                  ? "border-leaf/60 bg-leaf/15"
                  : shown
                    ? "border-gold bg-night-2"
                    : "border-edge bg-night-2 active:scale-95"
              }`}
            >
              {shown ? (
                <>
                  <span className="text-3xl" aria-hidden>
                    {LOOK[symbol]}
                  </span>
                  <span className="text-[0.6rem] tracking-wider text-mute uppercase">{symbol}</span>
                </>
              ) : (
                <span className="font-display text-2xl text-mute" aria-hidden>
                  ?
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-center text-sm text-mute">
        {found.length === 0 && up.length === 0 && misses === 0 ? "The clock starts on your first flip." : "The clock is running."}
      </p>
    </div>
  );
}
