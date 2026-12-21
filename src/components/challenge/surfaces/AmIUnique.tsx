"use client";

import { useEffect, useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { letterRule, pickAllowed, type UniqueQuestion } from "@/modules/challenge-engine";
import { SurfaceDone } from "./SurfaceDone";

/** What each answer scored, for the try-it version, where the pretend players are already in. */
export interface UniqueOutcome {
  points: number[];
  /** How many others picked the same, question by question. */
  others: number[];
}

/**
 * Am I Unique. Seven questions, one at a time, each with its own clock. Tap the
 * answer you think nobody else will pick. A long list can be narrowed by typing,
 * and with the letter twist anything that doesn't start right is greyed out.
 *
 * The first question is up as soon as they press Start. After that a question only
 * starts when you ask for it, so the clock never runs while somebody has put the phone
 * down.
 */
export function AmIUnique({
  questions,
  seconds,
  twistId,
  score,
  after = "Locked in. Everybody's answers are read out at the deadline, and that's when you find out which of yours nobody else picked.",
  onDone,
}: {
  questions: UniqueQuestion[];
  seconds: number;
  twistId?: string;
  /** Try-it only: scores the seven against the pretend players straight away. */
  score?: (picks: (string | null)[]) => UniqueOutcome;
  after?: string;
  onDone: (picks: (string | null)[]) => void;
}) {
  const [at, setAt] = useState(0);
  const [asking, setAsking] = useState(true);
  const [chosen, setChosen] = useState<string | null>(null);
  const [picks, setPicks] = useState<(string | null)[]>([]);
  const [filter, setFilter] = useState("");
  const [left, setLeft] = useState(seconds * 1000);
  /** Null until the first question's clock is started, once it is on the screen. */
  const startedAt = useRef<number | null>(null);
  const chosenRef = useRef<string | null>(null);

  const q = questions[at];
  const done = picks.length === questions.length;
  const letter = twistId === "A109-t1" ? letterRule(picks) : null;

  function ask() {
    startedAt.current = nowMs();
    chosenRef.current = null;
    setChosen(null);
    setFilter("");
    setLeft(seconds * 1000);
    setAsking(true);
  }

  function lockIn(answer: string | null) {
    setAsking(false);
    setPicks((p) => [...p, answer]);
    setAt((i) => i + 1);
  }

  function choose(answer: string) {
    chosenRef.current = answer;
    setChosen(answer);
  }

  // The clock. Its tick sets state from a timer, never from the effect itself.
  useEffect(() => {
    if (!asking) return;
    const from = (startedAt.current ??= nowMs());
    const timer = window.setInterval(() => {
      const remaining = seconds * 1000 - (nowMs() - from);
      if (remaining <= 0) {
        window.clearInterval(timer);
        // Whatever was tapped when the time ran out still counts.
        const answer = chosenRef.current;
        setAsking(false);
        setPicks((p) => [...p, answer]);
        setAt((i) => i + 1);
      } else {
        setLeft(remaining);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [asking, seconds]);

  if (done) {
    const outcome = score?.(picks);
    const total = outcome?.points.reduce((a, b) => a + b, 0);
    return (
      <SurfaceDone heading={outcome ? `${total} points` : "Seven answers in"} tone="gold" onSubmit={() => onDone(picks)}>
        <ul className="mt-2 space-y-2 text-left">
          {questions.map((question, i) => (
            <li key={question.id} className="rounded-xl border border-edge bg-night-2 px-3 py-2">
              <p className="text-xs text-mute">{question.asks}</p>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-txt">{picks[i] ?? "Out of time"}</p>
                {outcome ? (
                  <p className={`shrink-0 text-sm ${outcome.points[i] === 100 ? "text-gold" : "text-mute"}`}>
                    {picks[i] ? (question.wrong.includes(picks[i]) ? "wrong answer ·" : othersWords(outcome.others[i])) : ""} {outcome.points[i]}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-mute">{after}</p>
      </SurfaceDone>
    );
  }

  if (!asking) {
    return (
      <div className="rounded-2xl border border-edge bg-night-2 p-6 text-center">
        <p className="text-sm text-mute">
          Question {at + 1} of {questions.length}
        </p>
        <p className="mt-2 text-txt">
          {seconds} seconds again. Ready?
        </p>
        {letter ? <p className="mt-2 text-sm text-gold">Everything has to start with {letter} now.</p> : null}
        <button type="button" onClick={ask} className="mt-5 w-full rounded-full bg-fire py-3 font-semibold text-night">
          Show me the next question
        </button>
      </div>
    );
  }

  const narrowed = q.answers.filter((a) => a.toLowerCase().includes(filter.trim().toLowerCase()));
  const share = Math.max(0, left / (seconds * 1000));
  return (
    <div>
      <div className="flex items-center justify-between text-sm text-mute">
        <span>
          Question {at + 1} of {questions.length}
        </span>
        <span className={`tabular-nums ${left < 6000 ? "text-fire" : ""}`}>{Math.ceil(left / 1000)}s</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-night-2">
        <div
          className={`h-full rounded-full ${left < 6000 ? "bg-fire" : "bg-gold"}`}
          style={{ width: `${share * 100}%`, transition: "width 200ms linear" }}
        />
      </div>
      <p className="mt-4 font-display text-2xl text-sand">{q.asks}</p>
      {letter ? <p className="mt-1 text-sm text-gold">Starts with {letter}</p> : null}
      {q.answers.length > 24 ? (
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Type to narrow the list"
          aria-label="Narrow the list"
          className="mt-3 w-full rounded-xl border border-edge bg-night-2 px-3 py-2 text-txt placeholder:text-mute"
        />
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {narrowed.map((a) => {
          const allowed = pickAllowed(q, a, picks, twistId);
          const on = chosen === a;
          return (
            <button
              key={a}
              type="button"
              disabled={!allowed}
              onClick={() => choose(a)}
              aria-pressed={on}
              className={`rounded-full border px-3 py-2 text-sm ${
                on ? "border-gold bg-gold text-night" : "border-edge bg-night-2 text-txt"
              } disabled:opacity-30`}
            >
              {a}
            </button>
          );
        })}
        {narrowed.length === 0 ? <p className="text-sm text-mute">Nothing on the list matches that.</p> : null}
      </div>
      <button
        type="button"
        disabled={!chosen}
        onClick={() => lockIn(chosen)}
        className="sticky bottom-3 mt-5 w-full rounded-full bg-fire py-3 font-semibold text-night shadow-lg disabled:bg-night-2 disabled:text-mute"
      >
        {chosen ? `Lock in ${chosen}` : "Tap an answer"}
      </button>
    </div>
  );
}

function othersWords(n: number): string {
  if (n === 0) return "nobody else ·";
  return `${n} ${n === 1 ? "other" : "others"} ·`;
}
