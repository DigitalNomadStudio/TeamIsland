"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import type { QuizShown, SaidAnswer } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { PickQuestions } from "./PickQuestions";

/**
 * Who Said What in a real season. Part one is your own answers, against the clock,
 * with the questions somebody already has struck out. Part two opens once the
 * answers have shut: everybody else's come back with the names off, and you say
 * whose each one is. Nobody finds out how they did until the deadline.
 */
export function LiveWhoSaid({
  me,
  part,
  taken,
  quiz,
  names,
  onDone,
}: {
  me: string;
  part: "one" | "two";
  /** Part one: questions somebody else has. */
  taken: string[];
  /** Part two. */
  quiz: QuizShown[];
  names: Record<string, string>;
  onDone: (result: SurfaceResult) => void;
}) {
  const [at, setAt] = useState<number | null>(null);
  const [guesses, setGuesses] = useState<string[]>([]);
  const startedAt = useRef(0);

  if (part === "one") {
    const others: SaidAnswer[] = taken.map((questionId) => ({ playerId: "somebody", questionId, said: "" }));
    return (
      <PickQuestions
        me={me}
        others={others}
        doneLabel="Send my answers"
        doneNote="Part two opens halfway to the deadline. Come back then and say who said what."
        onDone={(mine) =>
          onDone({ score: 0, answer: { kind: "said", said: mine.map(({ questionId, said }) => ({ questionId, said })) } })
        }
      />
    );
  }

  if (at === null) {
    return (
      <div>
        <div className="rounded-2xl border border-edge bg-night-2 p-5">
          <p className="font-display text-2xl text-sand">Part two. Who said it?</p>
          <p className="mt-2 text-txt">
            You see {quiz.length} answers with the names taken off, and four players for each. Tap the one you think said
            it. Most right wins, and a tie goes to the quicker player.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            startedAt.current = nowMs();
            setAt(0);
          }}
          className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night"
        >
          Start
        </button>
      </div>
    );
  }

  if (at >= quiz.length) {
    return (
      <div>
        <div className="rounded-2xl border border-gold/50 bg-gold/10 p-5 text-center">
          <p className="font-display text-3xl text-sand">All {quiz.length} done</p>
          <p className="mt-2 text-txt">Who was right comes out at the deadline, all at once.</p>
        </div>
        <button
          type="button"
          onClick={() => onDone({ score: 0, answer: { kind: "said", guesses, ms: nowMs() - startedAt.current } })}
          className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night"
        >
          Send it in
        </button>
      </div>
    );
  }

  const q = quiz[at];
  return (
    <div>
      <p className="text-sm text-mute">
        Answer {at + 1} of {quiz.length}
      </p>
      <div className="mt-3 flex min-h-36 flex-col justify-center rounded-2xl border border-edge bg-night-2 p-5">
        <p className="text-sm text-mute">{q.asks}</p>
        <p className="mt-2 font-display text-2xl leading-snug break-words text-sand">&ldquo;{q.said}&rdquo;</p>
      </div>
      <p className="mt-4 text-center text-txt">Who said it?</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {q.optionIds.map((id) => (
          <button
            key={`${at}-${id}`}
            type="button"
            onClick={() => {
              setGuesses([...guesses, id]);
              setAt(at + 1);
            }}
            className="rounded-2xl border border-gold/60 bg-night-2 px-2 py-5 text-lg font-semibold break-words text-sand active:bg-gold active:text-night"
          >
            {names[id] ?? "A player"}
          </button>
        ))}
      </div>
    </div>
  );
}
