"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { peerQuiz, pretendScores, type SaidAnswer } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { PickQuestions } from "./PickQuestions";
import { SurfaceDone } from "./SurfaceDone";

const ME = "you";

/**
 * Who Said What. Part one is your own answers and part two is the quiz on everybody
 * else's. In a season you would know these people. Trying it alone you don't, so there
 * is a line about each of them to read in between, and it never gives an answer away.
 */
export function WhoSaidWhat({
  answers,
  about,
  seed,
  names,
  onDone,
}: {
  answers: SaidAnswer[];
  /** Who the pretend players are, by name. */
  about: Record<string, string>;
  seed: string;
  names: string[];
  onDone: (result: SurfaceResult) => void;
}) {
  const [mine, setMine] = useState<SaidAnswer[] | null>(null);
  /** The answer we're up to. Null until part two starts. */
  const [at, setAt] = useState<number | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef<number | null>(null);
  const questions = peerQuiz(seed, answers, ME);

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
    window.scrollTo(0, 0);
  }

  if (mine === null) {
    return (
      <PickQuestions
        me={ME}
        others={answers}
        onDone={(said) => {
          setMine(said);
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  if (result) {
    const spotted = pretendScores(`${seed}:spotted`, mine.map((a) => a.questionId), 1, names.length - 1);
    return (
      <SurfaceDone
        heading={`${result.score} out of ${questions.length}`}
        tone={result.score > questions.length / 2 ? "gold" : "fire"}
        onSubmit={() => onDone(result)}
      >
        <ul className="space-y-3 text-left text-sm">
          {questions.map((q, i) => {
            const right = picks[i] === q.answerId;
            return (
              <li key={q.questionId} className="flex gap-2">
                <span role="img" aria-label={right ? "Right" : "Wrong"} className={right ? "text-leaf" : "text-fire"}>
                  {right ? "✓" : "✕"}
                </span>
                <span>
                  &ldquo;{q.said}&rdquo; was <strong className="text-sand">{q.answerId}</strong>
                  {right ? "" : `, not ${picks[i]}`}
                </span>
              </li>
            );
          })}
        </ul>
        {mine.length > 0 ? (
          <>
            <p className="mt-5 text-left font-display text-xl text-gold">And yours</p>
            <ul className="mt-2 space-y-2 text-left text-sm">
              {mine.map((a) => (
                <li key={a.questionId}>
                  &ldquo;{a.said}&rdquo;: {spotted[a.questionId]} of {names.length} knew it was you.
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </SurfaceDone>
    );
  }

  if (at === null) {
    return (
      <div>
        <div className="rounded-2xl border border-edge bg-night-2 p-5">
          <p className="font-display text-2xl text-sand">Part two. Who said it?</p>
          <p className="mt-2 text-txt">
            You see an answer with the name taken off, and four players. Tap the one you think said it.
          </p>
        </div>
        <p className="mt-5 text-txt">
          In a season you&apos;d know these people. Here they&apos;re pretend, so this is who they are.
        </p>
        <ul className="mt-3 space-y-2">
          {names.map((name) => (
            <li key={name} className="rounded-2xl border border-edge bg-night-2 px-4 py-3">
              <span className="font-semibold text-gold">{name}.</span> <span className="text-txt">{about[name]}</span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={start} className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night">
          Start the quiz
        </button>
      </div>
    );
  }

  const q = questions[at];
  return (
    <div>
      <p className="text-sm text-mute">
        Answer {at + 1} of {questions.length}
      </p>
      <div className="mt-3 flex min-h-36 flex-col justify-center rounded-2xl border border-edge bg-night-2 p-5">
        <p className="text-sm text-mute">{q.asks}</p>
        <p className="mt-2 font-display text-2xl leading-snug text-sand">&ldquo;{q.said}&rdquo;</p>
      </div>
      <p className="mt-4 text-center text-txt">Who said it?</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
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
