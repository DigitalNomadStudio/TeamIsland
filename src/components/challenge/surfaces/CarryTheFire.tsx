"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { FIRE_HINT_MS, fireHint, stoppedShort, torchesLit, turnPiece, type FireBoard } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { FirePaths } from "./FirePaths";
import { PuzzleButtons, hintCount, spoken } from "./PuzzleButtons";
import { SurfaceDone } from "./SurfaceDone";

/**
 * Carry the Fire. The board stays hidden until the clock starts, so nobody works it out
 * first and then taps it in. It is over the moment every torch is lit.
 */
export function CarryTheFire({
  board,
  onDone,
}: {
  board: FireBoard;
  onDone: (result: SurfaceResult) => void;
}) {
  const [turns, setTurns] = useState<number[]>(() => board.pieces.map(() => 0));
  const [started, setStarted] = useState(false);
  const [taps, setTaps] = useState(0);
  /** The pieces a hint has put right. They stay put. */
  const [hinted, setHinted] = useState<number[]>([]);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef(0);
  const top = useRef<HTMLDivElement>(null);

  const lit = torchesLit(board, facing(turns));
  const out = board.torches.length - lit;
  const hintTime = spoken(hinted.length * FIRE_HINT_MS);
  const hintWords = hintCount(hinted.length);

  function start() {
    // The clock is read here, in a handler, and never in a render.
    startedAt.current = nowMs();
    setStarted(true);
    // Up past the heading, so the whole board fits on the screen.
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  }

  function facing(after: number[]): number[] {
    return board.pieces.map((p, i) => turnPiece(p, after[i]));
  }

  /** Turns a piece, and ends it if that lit the last torch. */
  function move(at: number, by: number, tapsNow: number, hintsNow: number) {
    const next = turns.map((t, i) => (i === at ? t + by : t));
    setTurns(next);
    if (torchesLit(board, facing(next)) === board.torches.length) {
      setResult({ score: nowMs() - startedAt.current + hintsNow * FIRE_HINT_MS, secondary: tapsNow });
    }
  }

  function turn(at: number) {
    if (result || hinted.includes(at)) return;
    setTaps(taps + 1);
    move(at, 1, taps + 1, hinted.length);
  }

  function hint() {
    const next = fireHint(board, facing(turns));
    if (result || !next) return;
    setHinted([...hinted, next.piece]);
    move(next.piece, next.turns, taps, hinted.length + 1);
  }

  if (!started) {
    return (
      <div>
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-center text-lg text-txt">
          {board.torches.length} torches to light. The clock starts when you see the board.
        </p>
        <button type="button" onClick={start} className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night">
          Show me the board
        </button>
      </div>
    );
  }

  if (result) {
    return (
      <div>
        <SurfaceDone
          heading={result.partial ? `${lit} of ${board.torches.length} lit` : spoken(result.score)}
          tone={result.partial ? "fire" : "gold"}
          onSubmit={() => onDone(result)}
        >
          {result.partial
            ? "You stopped before the end. Anybody who finishes is ahead of you."
            : `Every torch is lit. It took you ${taps} ${taps === 1 ? "tap" : "taps"}.${
                hinted.length > 0 ? ` That is with ${hintTime} added for ${hintWords}.` : ""
              }`}
        </SurfaceDone>
        <div className="mt-5" aria-hidden>
          <FirePaths board={board} turns={turns} />
        </div>
      </div>
    );
  }

  return (
    <div ref={top}>
      <div className="mb-3 flex items-baseline justify-between text-sm text-mute">
        <p role="status">{`${lit} of ${board.torches.length} torches lit`}</p>
        <p>{hinted.length > 0 ? `${hintWords}, ${hintTime} added` : taps === 1 ? "1 tap" : `${taps} taps`}</p>
      </div>
      <FirePaths board={board} turns={turns} hinted={hinted} onTurn={turn} />
      <p className="mt-3 text-center text-sm text-mute">Tap a piece to turn it. The clock is running.</p>
      <PuzzleButtons
        hintSays={`It turns one piece the right way, and adds ${FIRE_HINT_MS / 1000} seconds.`}
        onHint={hint}
        onStop={() => setResult({ score: stoppedShort(out), secondary: taps, partial: true })}
      />
    </div>
  );
}
