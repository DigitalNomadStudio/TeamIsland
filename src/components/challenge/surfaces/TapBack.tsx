"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { ISLAND_SYMBOLS, type IslandSymbol } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";
import { SymbolFace, symbolTile } from "./SymbolFace";

/**
 * Lights in Order, and the shape most of the catalogue's brain challenges take:
 * the whole game is on the screen, the app scores it the instant it ends, and
 * there is nothing to upload and nobody to judge.
 *
 * The sequence is generated in the module from the instance's seed, so every
 * player in the season gets the same one and a dispute can be replayed.
 */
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
        onStop={() => onDone({ ...result, stop: true })}
      >
        {result.score === 0
          ? "You didn't get through the first round."
          : `You got through ${result.score} ${result.score === 1 ? "round" : "rounds"}. That's ${rounds[result.score - 1].length} symbols in order.`}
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
              className={`${symbolTile(isLit)} active:scale-95 disabled:opacity-60`}
            >
              <SymbolFace symbol={symbol} lit={isLit} />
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
