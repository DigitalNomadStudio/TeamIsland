"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { ISLAND_SYMBOLS, type IslandSymbol } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

/**
 * Lights in Order, and the shape most of the catalogue's brain challenges take:
 * the whole game is on the screen, the app scores it the instant it ends, and
 * there is nothing to upload and nobody to judge.
 *
 * The sequence is generated in the module from the instance's seed, so every
 * player in the season gets the same one and a dispute can be replayed.
 *
 * The symbols are named on the tiles rather than left as six colours, because
 * a memory game that can only be played by somebody who sees colour the usual
 * way is a memory game half the island cannot play.
 */
const LOOK: Record<IslandSymbol, { bg: string; shape: string }> = {
  torch: { bg: "bg-fire", shape: "rounded-full" },
  shell: { bg: "bg-gold", shape: "rounded-[40%_40%_50%_50%]" },
  leaf: { bg: "bg-leaf", shape: "rounded-[50%_10%_50%_10%]" },
  stone: { bg: "bg-mute", shape: "rounded-md" },
  rope: { bg: "bg-sand-2", shape: "rounded-[30%]" },
  drum: { bg: "bg-edge", shape: "rounded-b-2xl rounded-t-md" },
};

export function TapBack({
  rounds,
  onDone,
}: {
  rounds: IslandSymbol[][];
  onDone: (result: SurfaceResult) => void;
}) {
  const [round, setRound] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [replaying, setReplaying] = useState(false);
  const [taps, setTaps] = useState<IslandSymbol[]>([]);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const sequence = rounds[round] ?? [];

  /** Play the round back. Timers start from a tap, never from an effect. */
  function watch() {
    if (startedAt.current === null) startedAt.current = nowMs();
    setReplaying(true);
    setTaps([]);
    setResult(null);
    timers.current.forEach(clearTimeout);
    timers.current = [];

    sequence.forEach((_, i) => {
      timers.current.push(setTimeout(() => setLit(i), i * 700));
      timers.current.push(setTimeout(() => setLit(null), i * 700 + 450));
    });
    timers.current.push(
      setTimeout(() => setReplaying(false), sequence.length * 700 + 150),
    );
  }

  function tap(symbol: IslandSymbol) {
    if (replaying) return;
    const next = [...taps, symbol];
    const wantedSoFar = sequence.slice(0, next.length);

    if (symbol !== wantedSoFar[next.length - 1]) {
      // One wrong tap ends the go. The score is the rounds you got through.
      const elapsed = startedAt.current === null ? 0 : nowMs() - startedAt.current;
      setResult({ score: round, secondary: elapsed, partial: round === 0 });
      return;
    }

    setTaps(next);

    if (next.length === sequence.length) {
      const done = round + 1;
      if (done >= rounds.length) {
        const elapsed = startedAt.current === null ? 0 : nowMs() - startedAt.current;
        setResult({ score: done, secondary: elapsed });
        return;
      }
      setRound(done);
      setTaps([]);
    }
  }

  if (result) {
    return (
      <SurfaceDone
        heading={result.score >= rounds.length ? "All the way" : "That was not it"}
        tone={result.score >= rounds.length ? "gold" : "fire"}
        onSubmit={() => onDone(result)}
      >
        You got through {result.score} {result.score === 1 ? "round" : "rounds"}, which means{" "}
        {rounds[Math.max(0, result.score - 1)]?.length ?? 3} symbols in order.
      </SurfaceDone>
    );
  }

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="text-sm text-mute">
          Round {round + 1} · {sequence.length} to remember
        </p>
        <p className="text-sm text-mute">
          {taps.length}/{sequence.length}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {ISLAND_SYMBOLS.map((symbol) => {
          const isLit = lit !== null && sequence[lit] === symbol;
          return (
            <button
              key={symbol}
              type="button"
              disabled={replaying}
              onClick={() => tap(symbol)}
              aria-label={symbol}
              className={`flex aspect-square flex-col items-center justify-center gap-2 border transition ${
                isLit
                  ? "scale-105 border-gold bg-night-2 shadow-[0_0_24px_var(--color-gold)]"
                  : "border-edge bg-night-2 active:scale-95"
              } rounded-2xl disabled:opacity-60`}
            >
              <span
                className={`h-9 w-9 ${LOOK[symbol].bg} ${LOOK[symbol].shape} ${
                  isLit ? "brightness-150" : ""
                }`}
              />
              <span className="text-[0.65rem] tracking-wider text-mute uppercase">{symbol}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={watch}
        disabled={replaying}
        className="mt-5 w-full rounded-full bg-fire py-3 font-semibold text-night disabled:opacity-60"
      >
        {replaying ? "Watch" : taps.length > 0 ? "Watch it again" : "Show me the sequence"}
      </button>
    </div>
  );
}
