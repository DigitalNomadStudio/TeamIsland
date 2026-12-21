"use client";

import { useEffect, useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { patternScore, pictureWords, type PatternPuzzle } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { PatternChoices, PatternGap, PatternPicture } from "../PatternPicture";
import { SurfaceDone } from "./SurfaceDone";

/** Columns are a class each, because the stylesheet only holds what is written out. */
const COLUMNS: Record<number, string> = { 1: "grid-cols-1", 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-5" };

const clock = (ms: number) => {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/**
 * Crack the Pattern. One puzzle on the screen at a time: the pictures to work it out
 * from, and the ones to choose between. Tap one and it drops into the gap, so you can
 * see whether it looks right before you go on. You can go back and change your mind.
 */
export function CrackThePattern({
  puzzles,
  showAnswers,
  onDone,
}: {
  puzzles: PatternPuzzle[];
  /** Go through them all at the end. Never in a real season, where others are still to play. */
  showAnswers: boolean;
  onDone: (result: SurfaceResult) => void;
}) {
  const [at, setAt] = useState(0);
  const [picks, setPicks] = useState<(number | null)[]>(() => puzzles.map(() => null));
  const [elapsed, setElapsed] = useState(0);
  const [took, setTook] = useState<number | null>(null);
  const startedAt = useRef<number | null>(null);
  const top = useRef<HTMLDivElement>(null);

  // The clock counts up. Its tick sets state from a timer, never from the effect itself.
  useEffect(() => {
    if (took !== null) return;
    const from = (startedAt.current ??= nowMs());
    const timer = window.setInterval(() => setElapsed(nowMs() - from), 500);
    return () => window.clearInterval(timer);
  }, [took]);

  // Each puzzle starts at the top of the screen, so all of it can be seen at once.
  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
  }, [at]);

  const puzzle = puzzles[at];
  const picked = picks[at];
  const last = at === puzzles.length - 1;

  if (took !== null) {
    const right = patternScore(puzzles, picks);
    return (
      <SurfaceDone
        heading={`${right} out of ${puzzles.length}`}
        tone="gold"
        onSubmit={() => onDone({ score: right, secondary: took })}
      >
        <p>In {clock(took)}.</p>
        {showAnswers ? (
          <ol className="mt-4 space-y-2 text-left">
            {puzzles.map((p, i) => {
              const got = picks[i] === p.answer;
              return (
                <li key={i} className="flex items-center gap-3 rounded-xl border border-edge bg-night-2 p-3">
                  <PatternPicture picture={p.choices[p.answer]} className="max-w-14 shrink-0" />
                  <div>
                    <p className={`text-sm font-semibold ${got ? "text-gold" : "text-fire"}`}>
                      {i + 1}. {got ? "✓ Right" : "✕ Missed"}
                    </p>
                    <p className="text-sm text-txt">{p.why}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="mt-2 text-sm text-mute">Everybody gets the same twenty, so keep them to yourself until it closes.</p>
        )}
      </SurfaceDone>
    );
  }

  function next() {
    if (last) {
      setTook(nowMs() - (startedAt.current ?? nowMs()));
      window.scrollTo(0, 0);
    } else {
      setAt(at + 1);
    }
  }

  return (
    <div ref={top}>
      <div className="flex items-center justify-between text-sm text-mute">
        <span>
          {at + 1} of {puzzles.length}
        </span>
        <span className="tabular-nums">{clock(elapsed)}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-night-2">
        <div className="h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${((at + 1) / puzzles.length) * 100}%` }} />
      </div>

      <p className="mt-3 text-center font-display text-2xl text-sand">{puzzle.asks}</p>

      {puzzle.board.length > 0 ? (
        <div className={`mx-auto mt-3 grid gap-2 ${COLUMNS[puzzle.columns]} ${puzzle.columns > 3 ? "" : "max-w-50"}`}>
          {puzzle.board.map((p, i) => {
            if (p) {
              return (
                <div key={i} role="img" aria-label={p.hole ? "The pattern, with a piece missing" : pictureWords(p)}>
                  <PatternPicture picture={p} />
                </div>
              );
            }
            return picked === null ? (
              <PatternGap key={i} />
            ) : (
              <div key={i} className="rounded-lg ring-2 ring-gold">
                <PatternPicture picture={puzzle.choices[picked]} />
              </div>
            );
          })}
        </div>
      ) : null}

      <PatternChoices says={puzzle.board.length > 0 ? "Tap the picture that fits" : "Tap the odd one out"}>
        <div
          key={at}
          className={`mx-auto grid gap-2 ${
            puzzle.choices.length > 4 ? "max-w-58 grid-cols-3" : puzzle.board.length > 0 ? "grid-cols-4" : "max-w-72 grid-cols-2"
          }`}
        >
          {puzzle.choices.map((c, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={picked === i}
              aria-label={`Choice ${i + 1}: ${pictureWords(c)}`}
              onClick={() => setPicks(picks.map((p, j) => (j === at ? i : p)))}
              className={`press rounded-xl border-4 transition ${picked === i ? "border-gold" : "border-transparent"}`}
            >
              <PatternPicture picture={c} />
            </button>
          ))}
        </div>
      </PatternChoices>

      <div className="sticky bottom-3 mt-3 flex gap-3">
        {at > 0 ? (
          <button type="button" onClick={() => setAt(at - 1)} className="rounded-full border border-edge bg-night px-5 py-3 text-txt shadow-lg">
            Back
          </button>
        ) : null}
        <button
          type="button"
          disabled={picked === null}
          onClick={next}
          className="flex-1 rounded-full bg-fire py-3 font-semibold text-night shadow-lg disabled:bg-night-2 disabled:text-mute"
        >
          {last ? "Finish" : "Next"}
        </button>
      </div>
    </div>
  );
}
