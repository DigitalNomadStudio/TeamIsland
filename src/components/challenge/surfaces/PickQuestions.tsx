"use client";

import { useState } from "react";
import {
  ANSWER_LENGTH,
  PICKING_MS,
  QUESTIONS_EACH,
  QUESTION_BANK,
  QUESTION_TOPICS,
  answerProblem,
  askedQuestion,
  pickProblem,
  type SaidAnswer,
} from "@/modules/challenge-engine";
import { clock, useCountdown } from "./countdown";

/**
 * Part one of Who Said What: pick three questions and answer them before the clock runs
 * out. A question somebody else has is struck out, without saying who has it.
 */
export function PickQuestions({
  me,
  others,
  onDone,
  doneLabel = "Go to part two",
  doneNote = "In a season, part two opens once everybody has had time to answer.",
}: {
  me: string;
  /** Everybody else's answers so far. Only which questions are gone is ever shown. */
  others: SaidAnswer[];
  onDone: (mine: SaidAnswer[]) => void;
  doneLabel?: string;
  doneNote?: string;
}) {
  const { leftMs, start, stop } = useCountdown(PICKING_MS);
  const [mine, setMine] = useState<SaidAnswer[]>([]);
  const [topic, setTopic] = useState(QUESTION_TOPICS[0]);
  const [picked, setPicked] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const all = [...others, ...mine];
  const finished = mine.length >= QUESTIONS_EACH || leftMs === 0;

  function pick(id: string) {
    const no = pickProblem(all, me, id);
    setProblem(no);
    if (no) return;
    setPicked(id);
    setSaid("");
    window.scrollTo(0, 0);
  }

  function keep() {
    if (!picked) return;
    const no = answerProblem(said);
    setProblem(no);
    if (no) return;
    const next = [...mine, { playerId: me, questionId: picked, said: said.trim() }];
    setMine(next);
    setPicked(null);
    if (next.length >= QUESTIONS_EACH) stop();
    window.scrollTo(0, 0);
  }

  if (leftMs === null) {
    return (
      <div>
        <div className="rounded-2xl border border-edge bg-night-2 p-5">
          <p className="font-display text-2xl text-sand">Part one. Your answers</p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-txt">
            <li>Pick three questions out of a hundred and answer them.</li>
            <li>Once you pick one, nobody else can have it.</li>
            <li>In part two, everybody guesses who said what.</li>
          </ul>
          <p className="mt-3 text-gold">You can tell the truth. You can also lie.</p>
        </div>
        <button type="button" onClick={start} className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night">
          Show me the questions
        </button>
        <p className="mt-3 text-center text-sm text-mute">You have {clock(PICKING_MS)} from when you tap.</p>
      </div>
    );
  }

  if (finished) {
    return (
      <div>
        <div role="status" className="rounded-2xl border border-gold/50 bg-gold/10 p-5">
          <p className="text-center font-display text-3xl text-sand">
            {mine.length >= QUESTIONS_EACH ? "You're in" : "Time's up"}
          </p>
          {mine.length < QUESTIONS_EACH ? (
            <p className="mt-2 text-center text-txt">
              You got {mine.length} of {QUESTIONS_EACH} done.
            </p>
          ) : null}
          <ul className="mt-4 space-y-3">
            {mine.map((a) => (
              <li key={a.questionId}>
                <p className="text-sm text-mute">{askedQuestion(a.questionId)?.asks}</p>
                <p className="text-lg text-sand">&ldquo;{a.said}&rdquo;</p>
              </li>
            ))}
          </ul>
        </div>
        <button
          type="button"
          onClick={() => onDone(mine)}
          className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night"
        >
          {doneLabel}
        </button>
        <p className="mt-3 text-center text-sm text-mute">{doneNote}</p>
      </div>
    );
  }

  const bar = (
    <p className="flex justify-between rounded-full border border-edge bg-night-2 px-4 py-2 text-sm">
      <span className="font-semibold text-gold">
        Question {mine.length + 1} of {QUESTIONS_EACH}
      </span>
      <span className="text-txt tabular-nums">{clock(leftMs)} left</span>
    </p>
  );

  if (picked) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          keep();
        }}
      >
        {bar}
        <label htmlFor="said" className="mt-5 block font-display text-2xl leading-snug text-sand">
          {askedQuestion(picked)?.asks}
        </label>
        <input
          id="said"
          value={said}
          onChange={(e) => {
            setSaid(e.target.value);
            setProblem(null);
          }}
          autoComplete="off"
          placeholder="True or not. Your call."
          className="mt-4 w-full rounded-2xl border border-edge bg-night-2 p-4 text-lg text-txt placeholder:text-mute"
        />
        <p className="mt-2 flex justify-between text-sm text-mute">
          <span role="status" className={problem ? "text-fire" : ""}>
            {problem ?? "Keep it short."}
          </span>
          <span className="tabular-nums">{ANSWER_LENGTH - said.trim().length}</span>
        </p>
        <button type="submit" className="mt-4 w-full rounded-full bg-fire py-4 font-semibold text-night">
          That&apos;s my answer
        </button>
        <button
          type="button"
          onClick={() => {
            setPicked(null);
            setProblem(null);
          }}
          className="mt-3 w-full rounded-full border border-edge py-3 text-txt"
        >
          Pick a different question
        </button>
      </form>
    );
  }

  return (
    <div>
      {bar}
      <div className="mt-4 flex flex-wrap gap-2">
        {QUESTION_TOPICS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={t === topic}
            onClick={() => {
              setTopic(t);
              setProblem(null);
            }}
            className={`min-h-11 rounded-full border px-4 text-sm ${
              t === topic ? "border-gold bg-gold font-semibold text-night" : "border-edge text-txt"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      <ul className="mt-4 space-y-2">
        {QUESTION_BANK.filter((q) => q.topic === topic).map((q) => {
          const gone = pickProblem(all, me, q.id) !== null;
          const isMine = mine.some((a) => a.questionId === q.id);
          return (
            <li key={q.id}>
              <button
                type="button"
                disabled={gone}
                onClick={() => pick(q.id)}
                className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left ${
                  gone ? "border-edge/50 text-mute/70" : "border-edge bg-night-2 text-txt active:border-gold"
                }`}
              >
                <span className={gone ? "line-through" : ""}>{q.asks}</span>
                {gone ? <span className="shrink-0 text-xs">{isMine ? "Yours" : "Taken"}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
