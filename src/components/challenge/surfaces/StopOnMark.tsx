"use client";

import { useEffect, useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { barAt, markPoints, type Mark } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

/**
 * Stop on the Mark. A bar sweeps, you tap, and the mark narrows every round.
 * Where the bar is at any moment is the module's sum, so what is drawn and what
 * is scored are the same number.
 */
export function StopOnMark({
  marks,
  reversed,
  onDone,
}: {
  marks: Mark[];
  reversed: boolean;
  onDone: (result: SurfaceResult) => void;
}) {
  const [stops, setStops] = useState<number[]>([]);
  const [moving, setMoving] = useState(false);
  const [at, setAt] = useState(reversed ? 100 : 0);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef(0);
  const frame = useRef<number | null>(null);
  /** The press under way is the one that stopped the bar. */
  const pressStopped = useRef(false);

  function still() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }

  // Cleanup only. Nothing sets state in the effect body.
  useEffect(() => still, []);

  // While it is stopped the round on screen is the one just played.
  const round = moving ? stops.length : Math.max(0, stops.length - 1);
  const mark = marks[round];
  const landed = !moving && stops.length > 0 ? markPoints(stops[round], mark) : null;
  const total = stops.reduce((n, s, i) => n + markPoints(s, marks[i]), 0);

  function go() {
    const { sweepMs } = marks[stops.length];
    startedAt.current = nowMs();
    setMoving(true);
    const draw = () => {
      setAt(barAt(nowMs() - startedAt.current, sweepMs, reversed));
      frame.current = requestAnimationFrame(draw);
    };
    frame.current = requestAnimationFrame(draw);
  }

  function stop() {
    still();
    const where = barAt(nowMs() - startedAt.current, mark.sweepMs, reversed);
    setAt(where);
    setMoving(false);
    setStops([...stops, where]);
  }

  function next() {
    if (stops.length < marks.length) {
      go();
      return;
    }
    setResult({ score: total });
  }

  if (result) {
    return (
      <SurfaceDone
        heading={`${result.score} points`}
        tone={result.score >= 50 ? "gold" : "fire"}
        onSubmit={() => onDone(result)}
        onStop={() => onDone({ ...result, stop: true })}
      >
        {stops.filter((s, i) => markPoints(s, marks[i]) > 0).length} of {marks.length} on the mark.
      </SurfaceDone>
    );
  }

  return (
    <div>
      <div className="flex items-baseline justify-between text-sm text-mute">
        <p>
          Round {round + 1} of {marks.length}
        </p>
        <p className="tabular-nums">{total} points</p>
      </div>

      <div className="relative mt-4 h-24 overflow-hidden rounded-2xl border border-edge bg-night-2" aria-hidden>
        <div
          className="absolute inset-y-0 border-x border-gold bg-gold/25"
          style={{ left: `${mark.at - mark.half}%`, width: `${mark.half * 2}%` }}
        />
        <div className="absolute inset-y-0 w-1 -translate-x-1/2 bg-fire" style={{ left: `${at}%` }} />
      </div>

      <p role="status" className="mt-4 h-8 text-center font-display text-2xl text-sand">
        {landed === null ? "" : landed === 0 ? "Missed it" : landed >= 9 ? `Dead on. ${landed}` : `On the mark. ${landed}`}
      </p>

      <button
        type="button"
        // Pointer down, not click: the finger landing is the moment that counts.
        onPointerDown={() => {
          pressStopped.current = moving;
          if (moving) stop();
        }}
        onClick={() => {
          // The press that stopped the bar must not start the next round as it lifts.
          if (pressStopped.current) {
            pressStopped.current = false;
            return;
          }
          // A keyboard press has no pointer behind it, so it stops the bar here.
          if (moving) stop();
          else next();
        }}
        className={`mt-3 w-full touch-none rounded-2xl border py-8 font-display text-3xl select-none ${
          moving ? "border-fire bg-fire text-night" : "border-gold text-gold"
        }`}
      >
        {moving ? "Stop" : stops.length === 0 ? "Start the bar" : stops.length < marks.length ? "Next round" : "See your score"}
      </button>
    </div>
  );
}
