"use client";

import { useState, type ReactNode } from "react";
import { bestGo, goSeed, type ScoringMode } from "@/modules/challenge-engine";
import type { SurfaceResult } from "./ChallengePlay";
import { AfterGo } from "./surfaces/SurfaceDone";

/**
 * Three goes at the same challenge, with the best one sent in. Which go is best is the
 * module's call. This keeps count, and deals the next one.
 */
export function Goes({
  count,
  mode,
  seed,
  describe,
  onDone,
  children,
}: {
  count: number;
  mode: ScoringMode;
  seed: string;
  describe: (score: number) => string;
  onDone: (result: SurfaceResult) => void;
  children: (seed: string, onDone: (result: SurfaceResult) => void) => ReactNode;
}) {
  const [goes, setGoes] = useState<SurfaceResult[]>([]);
  const [stopped, setStopped] = useState(false);

  if (count <= 1) return children(seed, onDone);

  const at = goes.length;
  const best = bestGo(mode, goes);

  if (stopped || at >= count) {
    return (
      <div>
        <div className="rounded-2xl border border-gold/50 bg-gold/10 p-5">
          <p className="text-center font-display text-3xl text-sand">Your best go</p>
          <ol className="mt-4 space-y-2">
            {goes.map((g, i) => (
              <li
                key={i}
                className={`flex items-center justify-between rounded-lg px-3 py-2 ${
                  i === best ? "bg-gold/20 font-semibold text-sand" : "text-mute"
                }`}
              >
                <span>Go {i + 1}</span>
                <span>
                  {describe(g.score)}
                  {i === best ? " · counts" : ""}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <button
          type="button"
          onClick={() => onDone(goes[best])}
          className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night"
        >
          Send my best in
        </button>
      </div>
    );
  }

  const last = at === count - 1;

  function keep(result: SurfaceResult, stop: boolean) {
    setGoes([...goes, result]);
    setStopped(stop);
    window.scrollTo(0, 0);
  }

  return (
    <>
      <p className="mb-4 flex justify-between rounded-full border border-edge bg-night-2 px-4 py-2 text-sm">
        <span className="font-semibold text-gold">
          Go {at + 1} of {count}
        </span>
        <span className="text-mute">{best === -1 ? "Your best one counts" : `Best so far: ${describe(goes[best].score)}`}</span>
      </p>
      <AfterGo value={{ next: last ? "See my best go" : `Have go ${at + 2} of ${count}`, canStop: !last }}>
        <div key={at}>{children(goSeed(seed, at), (result) => keep(result, result.stop === true))}</div>
      </AfterGo>
    </>
  );
}
