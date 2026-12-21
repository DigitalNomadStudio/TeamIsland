"use client";

import { useState } from "react";
import { CROWD_MAX, numberProblem } from "@/modules/challenge-engine";
import { SurfaceDone } from "./SurfaceDone";

/**
 * Split the Difference. Like Closest Without Going Over, except that there is no
 * hidden number for the screen to hold: there is not one until everybody has
 * picked.
 */
export function CrowdNumber({
  half,
  twistId,
  after = "Locked in. Every number is read out at the deadline, and the one to hit is worked out from all of them.",
  onDone,
}: {
  half: boolean;
  twistId?: string;
  /** What happens next, under the number. */
  after?: string;
  onDone: (value: number) => void;
}) {
  const [value, setValue] = useState(CROWD_MAX / 2);
  const [locked, setLocked] = useState(false);
  const problem = numberProblem(value, twistId);
  const share = half ? "half" : "two thirds of";

  if (locked) {
    return (
      <SurfaceDone heading={String(value)} tone="gold" onSubmit={() => onDone(value)}>
        {after}
      </SurfaceDone>
    );
  }

  const step = (by: number) => setValue(Math.max(0, Math.min(CROWD_MAX, value + by)));
  return (
    <div>
      <div className="rounded-2xl border border-edge bg-night-2 p-6 text-center">
        <p className="text-sm text-mute">Your number</p>
        <div className="mt-1 flex items-center justify-between">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="One less"
            className="h-12 w-12 rounded-full border border-edge text-2xl text-txt"
          >
            −
          </button>
          <p className="font-display text-7xl text-sand tabular-nums">{value}</p>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="One more"
            className="h-12 w-12 rounded-full border border-edge text-2xl text-txt"
          >
            +
          </button>
        </div>
        <input
          type="range"
          min={0}
          max={CROWD_MAX}
          value={value}
          onChange={(e) => setValue(Number(e.target.value))}
          aria-label="Your number"
          className="mt-5 w-full accent-[var(--color-fire)]"
        />
        <div className="flex justify-between text-xs text-mute">
          <span>0</span>
          <span>{CROWD_MAX}</span>
        </div>
      </div>
      <button
        type="button"
        disabled={problem !== null}
        onClick={() => setLocked(true)}
        className="mt-5 w-full rounded-full bg-fire py-3 font-semibold text-night disabled:opacity-40"
      >
        Lock it in
      </button>
      <p className={`mt-4 text-center text-sm ${problem ? "text-fire" : "text-mute"}`}>
        {problem ?? `Closest to ${share} the average takes it. So what will everybody else pick?`}
      </p>
    </div>
  );
}
