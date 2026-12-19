"use client";

import { useState } from "react";

/** A time, said the way a person says it. */
export function spoken(ms: number): string {
  const total = Math.floor(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes === 0) return `${seconds} seconds`;
  return seconds === 0 ? `${minutes} min` : `${minutes} min ${seconds} sec`;
}

export const hintCount = (n: number): string => `${n} ${n === 1 ? "hint" : "hints"}`;

/** What sits under a puzzle: a hint that costs time, and a way to stop that asks first. */
export function PuzzleButtons({ hintSays, onHint, onStop }: { hintSays: string; onHint: () => void; onStop: () => void }) {
  const [stopping, setStopping] = useState(false);

  if (stopping) {
    return (
      <div className="mt-5 rounded-2xl border border-fire/50 bg-fire/10 p-4 text-center">
        <p className="text-txt">Stop here? You only get one go.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setStopping(false)}
            className="min-h-11 rounded-full bg-fire font-semibold text-night"
          >
            Keep going
          </button>
          <button type="button" onClick={onStop} className="min-h-11 rounded-full border border-edge text-txt">
            Stop
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={onHint}
        className="press min-h-12 w-full rounded-full border-2 border-gold font-semibold text-gold"
      >
        Give me a hint
      </button>
      <p className="mt-1 text-center text-sm text-mute">{hintSays}</p>
      <button
        type="button"
        onClick={() => setStopping(true)}
        className="mt-4 min-h-11 w-full rounded-full border border-edge text-sm text-txt"
      >
        Stop here
      </button>
    </div>
  );
}
