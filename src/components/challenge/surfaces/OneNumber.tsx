"use client";

import { useState } from "react";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

/**
 * Closest Without Going Over, and the shape of every hidden-answer challenge:
 * you lock one thing in, nobody sees anybody else's, and the whole lot is
 * revealed at once at the deadline in the host's voice.
 *
 * Nothing on this screen shows another player's number, and that is a rule
 * rather than an omission — seeing a rival's guess would change how you play,
 * so the values stay hidden until the instance closes.
 */
export function OneNumber({
  max,
  target,
  onDone,
}: {
  max: number;
  /** The host's hidden number. Never rendered before the lock. */
  target: number;
  onDone: (result: SurfaceResult) => void;
}) {
  const [guess, setGuess] = useState(Math.round(max / 2));
  const [locked, setLocked] = useState<number | null>(null);

  function lock() {
    setLocked(guess);
  }

  if (locked !== null) {
    const over = locked > target;
    return (
      <SurfaceDone
        heading={String(locked)}
        tone="gold"
        onSubmit={() =>
          // `closest` ranks on the distance, lowest first. Going over is out of
          // it entirely, so it comes in as a partial, not a very bad number.
          onDone({ score: over ? locked - target : target - locked, partial: over })
        }
      >
        Locked in. Nobody sees that until the deadline, and then every number is read out
        at once.
      </SurfaceDone>
    );
  }

  return (
    <div>
      <div className="rounded-2xl border border-edge bg-night-2 p-6 text-center">
        <p className="text-sm text-mute">Your number</p>
        <p className="mt-1 font-display text-7xl text-sand tabular-nums">{guess}</p>
        <input
          type="range"
          min={1}
          max={max}
          value={guess}
          onChange={(e) => setGuess(Number(e.target.value))}
          aria-label="Your number"
          className="mt-5 w-full accent-[var(--color-fire)]"
        />
        <div className="flex justify-between text-xs text-mute">
          <span>1</span>
          <span>{max}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={lock}
        className="mt-5 w-full rounded-full bg-fire py-3 font-semibold text-night"
      >
        Lock it in
      </button>

      <p className="mt-4 text-center text-sm text-mute">
        Closest without going over takes it. Go over and you are out of it, so high is the
        risk.
      </p>
    </div>
  );
}
