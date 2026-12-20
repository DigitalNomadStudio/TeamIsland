"use client";

import { useState } from "react";
import { PLATES, shotRules, shotsProblem, type Answer } from "@/modules/challenge-engine";
import { SurfaceDone } from "./SurfaceDone";

/**
 * Secret Allocation. Who you shoot at is yours until the deadline, and then it
 * is everybody's, with your name on it. The screen says so before you lock it in.
 */
export function SecretShots({
  targets,
  twistId,
  onDone,
}: {
  targets: { id: string; name: string }[];
  twistId?: string;
  onDone: (answer: Answer) => void;
}) {
  const [at, setAt] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const { each, spend } = shotRules(twistId, targets.length);
  const left = spend - at.length;
  const problem = shotsProblem(at, targets.map((t) => t.id), twistId);

  if (locked || targets.length === 0) {
    return (
      <SurfaceDone heading="Locked in" tone="gold" onSubmit={() => onDone({ kind: "shots", at })}>
        {targets.length === 0
          ? "There is nobody else on your ladder to shoot at, so your plates are safe."
          : "Nobody sees that until the deadline. Then every shot is read out, and whose it was."}
      </SurfaceDone>
    );
  }

  function takeBack(id: string) {
    const i = at.lastIndexOf(id);
    setAt(at.filter((_, j) => j !== i));
  }

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 border-b border-edge bg-night/95 px-4 py-3">
        <p className="text-lg text-sand">
          {left === 0 ? "All spent" : `${left} ${left === 1 ? "shot" : "shots"} to spend`}
        </p>
        <p className="text-sm text-mute">
          Everybody has {PLATES} plates, you included. Most left standing wins.
          {each < spend ? ` No more than ${each} at one player.` : ""}
        </p>
      </div>
      <ul className="mt-3 space-y-2">
        {targets.map((t) => {
          const n = at.filter((x) => x === t.id).length;
          return (
            <li
              key={t.id}
              className={`flex items-center gap-3 rounded-xl border p-2 pl-4 ${
                n > 0 ? "border-fire bg-fire/10" : "border-edge bg-night-2"
              }`}
            >
              <span className="min-w-0 flex-1 truncate text-txt">{t.name}</span>
              <button
                type="button"
                disabled={n === 0}
                onClick={() => takeBack(t.id)}
                aria-label={`Take a shot back from ${t.name}`}
                className="h-11 w-11 rounded-full border border-edge text-xl text-txt disabled:opacity-30"
              >
                −
              </button>
              <span className="w-5 text-center text-lg text-sand tabular-nums">{n}</span>
              <button
                type="button"
                disabled={left === 0 || n === each}
                onClick={() => setAt([...at, t.id])}
                aria-label={`Shoot at ${t.name}`}
                className="h-11 w-11 rounded-full border border-fire text-xl text-fire disabled:opacity-30"
              >
                +
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled={problem !== null}
        onClick={() => setLocked(true)}
        className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-40"
      >
        Lock it in
      </button>
      <p className="mt-3 text-center text-sm text-mute">At the deadline everybody finds out who you shot at.</p>
    </div>
  );
}
