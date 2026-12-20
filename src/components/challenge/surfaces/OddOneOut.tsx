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
 * Odd One Out. One of the shapes is turned or sized differently, and a wrong tap
 * ends it. Never a difference of colour, so it is the same game for everybody.
 */
export function OddOneOut({
  rounds,
  noZoom,
  onDone,
}: {
  rounds: OddRound[];
  noZoom: boolean;
  onDone: (result: SurfaceResult) => void;
}) {
  const [round, setRound] = useState(0);
  const [running, setRunning] = useState(false);
  const [wrongAt, setWrongAt] = useState<number | null>(null);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const shownAt = useRef(0);
  const lastRight = useRef(0);

  const now = rounds[round];

  function start() {
    shownAt.current = nowMs();
    setRunning(true);
  }

  function tap(i: number) {
    if (wrongAt !== null || !now) return;
    if (i !== now.odd) {
      setWrongAt(i);
      setResult({ score: round, secondary: round === 0 ? 0 : oddSpeed(lastRight.current), partial: round === 0 });
      return;
    }
    lastRight.current = nowMs() - shownAt.current;
    const next = round + 1;
    if (next === rounds.length) {
      setResult({ score: next, secondary: oddSpeed(lastRight.current) });
      return;
    }
    setRound(next);
    shownAt.current = nowMs();
  }

  if (result && wrongAt === null) {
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
        <button type="button" onClick={start} className="mt-5 w-full rounded-full bg-fire py-3 font-semibold text-night">
          Show me the first one
        </button>
      </div>
    );
  }

  return (
    <div className={noZoom ? "touch-pan-y" : undefined}>
      <p className="text-sm text-mute">
        Round {round + 1} of {rounds.length}
      </p>
      <div className={`mt-4 grid gap-2 ${COLUMNS[now.columns]}`}>
        {Array.from({ length: now.count }, (_, i) => {
          const odd = i === now.odd;
          const over = wrongAt !== null;
          return (
            <button
              key={`${round}-${i}`}
              type="button"
              onClick={() => tap(i)}
              aria-label={`Shape ${i + 1}`}
              className={`flex aspect-square items-center justify-center rounded-xl border bg-night-2 p-1 ${
                over && odd ? "border-gold bg-gold/15" : over && i === wrongAt ? "border-fire" : "border-edge"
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
            heading={round === 1 ? "One round" : `${round} rounds`}
            tone={round >= 8 ? "gold" : "fire"}
            onSubmit={() => onDone(result)}
          >
            It was the one ringed in gold.
          </SurfaceDone>
        </div>
      ) : null}
    </div>
  );
}
