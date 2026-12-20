"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import type { AboutQuestion, Answer, Ask } from "@/modules/challenge-engine";
import { SurfaceDone } from "./SurfaceDone";

/**
 * Who Said What. Yours first, with no clock on it, then your guesses about the
 * others against the clock.
 *
 * Nothing here says whether a guess was right. Nobody knows yet, the app
 * included: the others may not have answered.
 */
export function WhoSaidWhat({
  questions,
  asks,
  nameOf,
  noBlanks,
  onDone,
}: {
  questions: AboutQuestion[];
  asks: Ask[];
  nameOf: (playerId: string) => string;
  noBlanks: boolean;
  onDone: (answer: Answer) => void;
}) {
  const [mine, setMine] = useState<(0 | 1)[]>([]);
  const [guesses, setGuesses] = useState<(0 | 1 | null)[]>([]);
  const [guessing, setGuessing] = useState(false);
  const [took, setTook] = useState(0);
  const startedAt = useRef(0);

  function begin() {
    startedAt.current = nowMs();
    setGuessing(true);
  }

  function guess(choice: 0 | 1 | null) {
    const next = [...guesses, choice];
    setGuesses(next);
    if (next.length === asks.length) setTook(nowMs() - startedAt.current);
  }

  if (mine.length < questions.length) {
    const q = questions[mine.length];
    return (
      <div>
        <p className="text-sm text-mute">
          About you · {mine.length + 1} of {questions.length}
        </p>
        <Choice key={q.id} options={q.options} onPick={(c) => setMine([...mine, c])} />
        {mine.length > 0 ? (
          <button
            type="button"
            onClick={() => setMine(mine.slice(0, -1))}
            className="mt-4 w-full py-2 text-sm text-mute underline"
          >
            Back one
          </button>
        ) : (
          <p className="mt-4 text-center text-sm text-mute">
            Everybody will be guessing these, and they are read out at the deadline.
          </p>
        )}
      </div>
    );
  }

  if (guesses.length === asks.length) {
    const answered = guesses.filter((g) => g !== null).length;
    return (
      <SurfaceDone
        heading="Locked in"
        tone="gold"
        onSubmit={() => onDone({ kind: "about", mine, guesses, ms: took })}
      >
        {asks.length === 0
          ? "There was nobody else to guess about, so yours are in for the others."
          : `You answered ${answered} of ${asks.length} in ${Math.round(took / 1000)} seconds. How many were right comes out at the deadline, once everybody has had their say.`}
      </SurfaceDone>
    );
  }

  if (!guessing) {
    return (
      <div className="rounded-2xl border border-edge bg-night-2 p-6 text-center">
        <p className="text-txt">That is you done. Now guess what the others said.</p>
        <p className="mt-2 text-sm text-mute">
          {asks.length} of them, and the clock only matters if two of you get the same number right.
        </p>
        <button type="button" onClick={begin} className="mt-5 w-full rounded-full bg-fire py-3 font-semibold text-night">
          Start guessing
        </button>
      </div>
    );
  }

  const ask = asks[guesses.length];
  return (
    <div>
      <p className="text-sm text-mute">
        {guesses.length + 1} of {asks.length}
      </p>
      <p className="mt-2 text-2xl text-sand">What did {nameOf(ask.playerId)} say?</p>
      <Choice key={guesses.length} options={ask.question.options} onPick={guess} />
      {noBlanks ? null : (
        <button type="button" onClick={() => guess(null)} className="mt-4 w-full py-2 text-sm text-mute underline">
          No idea. Skip it.
        </button>
      )}
    </div>
  );
}

function Choice({ options, onPick }: { options: [string, string]; onPick: (choice: 0 | 1) => void }) {
  return (
    <div className="mt-4 grid gap-3">
      {options.map((text, i) => (
        <button
          key={text}
          type="button"
          onClick={() => onPick(i as 0 | 1)}
          className="rounded-2xl border border-edge bg-night-2 px-4 py-6 text-xl text-sand transition active:scale-[0.98] active:border-gold"
        >
          {text}
        </button>
      ))}
    </div>
  );
}
