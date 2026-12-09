"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import type { LoreQuestion } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

/**
 * True or Not, and the shape every quiz in the catalogue takes: one question at
 * a time, no scrolling back, and the app scores it on the spot.
 *
 * The questions are about how the game itself works, so a player who keeps
 * getting them right is a player who read the rules — and the challenge teaches
 * them to everybody else on the way past.
 */
export function TrueOrNot({
  questions,
  onDone,
}: {
  questions: LoreQuestion[];
  onDone: (result: SurfaceResult) => void;
}) {
  const [at, setAt] = useState(0);
  const [missed, setMissed] = useState<LoreQuestion | null>(null);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef<number | null>(null);

  const question = questions[at];

  function answer(said: boolean) {
    if (startedAt.current === null) startedAt.current = nowMs();
    const elapsed = nowMs() - startedAt.current;

    if (said !== question.answer) {
      // One wrong answer ends the run, which is what makes three minutes tense.
      setMissed(question);
      setResult({ score: at, secondary: elapsed, partial: at === 0 });
      return;
    }

    const done = at + 1;
    if (done >= questions.length) {
      setResult({ score: done, secondary: elapsed });
      return;
    }
    setAt(done);
  }

  if (result) {
    return (
      <SurfaceDone
        heading={missed ? "Run over" : "The whole run"}
        tone={missed ? "fire" : "gold"}
        onSubmit={() => onDone(result)}
      >
        {missed ? (
          <>
            <p>
              {at} {at === 1 ? "answer" : "answers"} before this one:
            </p>
            <p className="mt-3 text-mute italic">“{missed.statement}”</p>
            <p className="mt-2 text-sm text-gold">
              That one was {missed.answer ? "true" : "not true"}.
            </p>
          </>
        ) : (
          <p>All {questions.length} of them, and not one wrong.</p>
        )}
      </SurfaceDone>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between text-sm text-mute">
        <span>
          Question {at + 1} of {questions.length}
        </span>
        <span>{at} in a row</span>
      </div>

      <div className="mt-3 flex h-2 overflow-hidden rounded-full border border-edge bg-night">
        <span
          className="h-full bg-gold transition-[width] duration-300"
          style={{ width: `${(at / questions.length) * 100}%` }}
        />
      </div>

      <div className="mt-6 flex min-h-36 items-center rounded-2xl border border-edge bg-night-2 p-5">
        <p className="text-xl leading-snug text-txt">{question.statement}</p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => answer(true)}
          className="rounded-full bg-leaf py-4 font-semibold text-night"
        >
          True
        </button>
        <button
          type="button"
          onClick={() => answer(false)}
          className="rounded-full bg-fire py-4 font-semibold text-night"
        >
          Not true
        </button>
      </div>

      <p className="mt-4 text-center text-sm text-mute">
        One wrong answer ends your run. There is no going back.
      </p>
    </div>
  );
}
