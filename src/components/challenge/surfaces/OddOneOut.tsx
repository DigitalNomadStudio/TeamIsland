"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { oddSpeed, type OddRound, type OddShape } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

/** Drawn on a 24 by 24 square. None of them looks the same turned or flipped. */
const SHAPES: Record<OddShape, string> = {
  arrow: "M12 2 L20 11 H15 V22 H9 V11 H4 Z",
  flag: "M5 2 H8 V4 L20 8 L8 13 V22 H5 Z",
  fish: "M2 12 C6 5 13 5 17 11 L22 7 V17 L17 13 C13 19 6 19 2 12 Z",
  boot: "M7 2 H14 V13 L21 16 V21 H7 Z",
};

/** Columns are a class each, because the stylesheet only holds what is written out. */
const COLUMNS: Record<number, string> = {
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
  6: "grid-cols-6",
  7: "grid-cols-7",
};

/**
 * Odd One Out. One shape in the grid is turned or sized differently. Tap it and
 * the next grid comes up. A wrong tap shows you the right one: the first is
 * forgiven, unless the twist says otherwise, and the next one ends your go.
 */
export function OddOneOut({
  rounds,
  slips,
  noZoom,
  onDone,
}: {
  rounds: OddRound[];
  /** How many wrong taps are forgiven. */
  slips: number;
  noZoom: boolean;
  onDone: (result: SurfaceResult) => void;
}) {
  const [round, setRound] = useState(0);
  const [running, setRunning] = useState(false);
  const [slipped, setSlipped] = useState(0);
  /** The tap that was wrong, while its grid is showing the answer. */
  const [wrongAt, setWrongAt] = useState<number | null>(null);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef(0);

  const now = rounds[round];
  const slipsLeft = slips - slipped;

  function start() {
    startedAt.current = nowMs();
    setRunning(true);
  }

  function finish(passed: number) {
    setResult({ score: passed, secondary: oddSpeed(nowMs() - startedAt.current), partial: passed === 0 });
  }

  function next() {
    setWrongAt(null);
    if (round + 1 === rounds.length) return finish(round);
    setRound(round + 1);
  }

  function tap(i: number) {
    if (wrongAt !== null || result || !now) return;
    if (i !== now.odd) {
      setWrongAt(i);
      if (slipsLeft > 0) setSlipped(slipped + 1);
      else finish(round);
      return;
    }
    if (round + 1 === rounds.length) return finish(rounds.length);
    setRound(round + 1);
  }

  if (result && result.score === rounds.length) {
    return (
      <SurfaceDone heading="Every last one" tone="gold" onSubmit={() => onDone(result)}>
        All {rounds.length} of them. Nobody can go further than that.
      </SurfaceDone>
    );
  }

  if (!running) {
    return (
      <div className="rounded-2xl border border-edge bg-night-2 p-6 text-center">
        <p className="text-txt">One shape in each grid is turned or sized differently. Tap it.</p>
        <p className="mt-2 text-sm text-mute">
          {slips > 0
            ? "Your first wrong tap is forgiven. The second one ends your go."
            : "One wrong tap and your go is over."}
        </p>
        <button type="button" onClick={start} className="mt-5 w-full rounded-full bg-fire py-3 font-semibold text-night">
          Show me the first one
        </button>
      </div>
    );
  }

  const showing = wrongAt !== null;
  return (
    <div className={noZoom ? "touch-pan-y" : undefined}>
      <div className="flex items-center justify-between text-sm text-mute">
        <span>
          Round {round + 1} of {rounds.length}
        </span>
        <span>{slips > 0 ? (slipsLeft > 0 ? "One slip left" : "No slips left") : "No slips"}</span>
      </div>
      <div className={`mt-4 grid gap-2 ${COLUMNS[now.columns]}`}>
        {Array.from({ length: now.count }, (_, i) => {
          const odd = i === now.odd;
          return (
            <button
              key={`${round}-${i}`}
              type="button"
              onClick={() => tap(i)}
              aria-label={`Shape ${i + 1}`}
              className={`flex aspect-square items-center justify-center rounded-xl border bg-night-2 p-1 ${
                showing && odd ? "border-gold bg-gold/15" : showing && i === wrongAt ? "border-fire" : "border-edge"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4/5 w-4/5 fill-sand"
                style={{ transform: `rotate(${odd ? now.oddTurn : now.turn}deg) scale(${odd ? now.oddScale : 1})` }}
                aria-hidden
              >
                <path d={SHAPES[now.shape]} />
              </svg>
            </button>
          );
        })}
      </div>
      {result ? (
        <div className="mt-5">
          <SurfaceDone
            heading={result.score === 1 ? "One round" : `${result.score} rounds`}
            tone={result.score >= 8 ? "gold" : "fire"}
            onSubmit={() => onDone(result)}
          >
            It was the one ringed in gold.
          </SurfaceDone>
        </div>
      ) : showing ? (
        <div className="mt-5 rounded-2xl border border-fire/50 bg-fire/10 p-5 text-center">
          <p className="text-txt">Not that one. It was the one ringed in gold. That was your slip.</p>
          <button type="button" onClick={next} className="mt-4 w-full rounded-full bg-fire py-3 font-semibold text-night">
            {round + 1 === rounds.length ? "Finish" : "Next grid"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
