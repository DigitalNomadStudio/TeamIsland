"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { pretendScores, type PeerFact, type PeerQuestion } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

/**
 * Who Said What. In a season you would know these from weeks of chatting. Trying it
 * alone there are no weeks, so the pretend players introduce themselves first, and the
 * clock doesn't start until the questions do.
 */
export function WhoSaidWhat({
  facts,
  questions,
  seed,
  names,
  onDone,
}: {
  facts: PeerFact[];
  questions: PeerQuestion[];
  seed: string;
  names: string[];
  onDone: (result: SurfaceResult) => void;
}) {
  const [at, setAt] = useState<number | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef<number | null>(null);

  function start() {
    startedAt.current = nowMs();
    setAt(0);
    window.scrollTo(0, 0);
  }

  function answer(id: string) {
    if (at === null) return;
    const all = [...picks, id];
    setPicks(all);
    if (all.length < questions.length) return setAt(at + 1);
    setResult({
      score: all.filter((p, i) => p === questions[i].answerId).length,
      secondary: nowMs() - (startedAt.current ?? nowMs()),
      rivals: pretendScores(seed, names, 2, questions.length),
    });
  }

  if (result) {
    return (
      <SurfaceDone
        heading={`${result.score} out of ${questions.length}`}
        tone={result.score > questions.length / 2 ? "gold" : "fire"}
        onSubmit={() => onDone(result)}
      >
        <ul className="space-y-2 text-left text-sm">
          {questions.map((q, i) => {
            const right = picks[i] === q.answerId;
            return (
              <li key={q.asks} className="flex gap-2">
                <span role="img" aria-label={right ? "Right" : "Wrong"} className={right ? "text-leaf" : "text-fire"}>
                  {right ? "✓" : "✕"}
                </span>
                <span>
                  {q.asks} <strong className="text-sand">{q.answerId}</strong>
                  {right ? "" : `, not ${picks[i]}`}
                </span>
              </li>
            );
          })}
        </ul>
      </SurfaceDone>
    );
  }

  if (at === null) {
    return (
      <div>
        <p className="text-txt">
          Meet the group. Read as long as you like, because you can&apos;t come back to this page.
        </p>
        <ul className="mt-4 space-y-2">
          {names.map((name) => (
            <li key={name} className="rounded-2xl border border-edge bg-night-2 px-4 py-3">
              <p className="font-semibold text-gold">{name}</p>
              {facts
                .filter((f) => f.playerId === name)
                .map((f) => (
                  <p key={f.said} className="mt-1 text-sm text-txt">
                    {f.said}
                  </p>
                ))}
            </li>
          ))}
        </ul>
        <button type="button" onClick={start} className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night">
          I&apos;ve got them. Ask me
        </button>
      </div>
    );
  }

  const q = questions[at];
  return (
    <div>
      <p className="text-sm text-mute">
        Question {at + 1} of {questions.length}
      </p>
      <p className="mt-3 flex min-h-28 items-center rounded-2xl border border-edge bg-night-2 p-5 text-xl leading-snug text-txt">
        {q.asks}
      </p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        {q.optionIds.map((id) => (
          <button
            key={`${at}-${id}`}
            type="button"
            onClick={() => answer(id)}
            className="rounded-2xl border border-gold/60 bg-night-2 py-5 text-lg font-semibold text-sand active:bg-gold active:text-night"
          >
            {id}
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-sm text-mute">Most right wins. A tie goes to the quicker player.</p>
    </div>
  );
}
