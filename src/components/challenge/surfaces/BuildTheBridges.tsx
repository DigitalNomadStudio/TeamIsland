"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { BRIDGE_HINT_MS, allJoined, bridgeHint, islandsDone, stoppedShort, type BridgeBoard } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { BridgeMap } from "./BridgeMap";
import { BridgePractice } from "./BridgePractice";
import { BridgeTable } from "./BridgeTable";
import { PuzzleButtons, hintCount, spoken } from "./PuzzleButtons";
import { SurfaceDone } from "./SurfaceDone";

/** Build the Bridges. Three taps of practice, then the real board, hidden until the clock starts. */
export function BuildTheBridges({ board, onDone }: { board: BridgeBoard; onDone: (result: SurfaceResult) => void }) {
  const [bridges, setBridges] = useState<number[]>(() => board.crossings.map(() => 0));
  const [started, setStarted] = useState(false);
  /** The practice is done, so the way on lights up. It works before that too. */
  const [practised, setPractised] = useState(false);
  const [taps, setTaps] = useState(0);
  const [hints, setHints] = useState(0);
  /** The crossing the last hint changed, until the next tap. */
  const [hinted, setHinted] = useState<number | undefined>(undefined);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef(0);
  const top = useRef<HTMLDivElement>(null);

  const all = board.islands.length;
  const done = islandsDone(board, bridges);
  const hintTime = spoken(hints * BRIDGE_HINT_MS);

  function start() {
    // The clock is read here, in a handler, and never in a render.
    startedAt.current = nowMs();
    setStarted(true);
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  }

  /** Changes the bridges, and ends it if that joined up the last of them. */
  function build(next: number[], tapsNow: number, hintsNow: number) {
    setBridges(next);
    if (allJoined(board, next)) {
      setResult({ score: nowMs() - startedAt.current + hintsNow * BRIDGE_HINT_MS, secondary: tapsNow });
    }
  }

  function tapped(next: number[]) {
    setTaps(taps + 1);
    setHinted(undefined);
    build(next, taps + 1, hints);
  }

  function hint() {
    const next = bridgeHint(board, bridges);
    if (!next) return;
    setHints(hints + 1);
    setHinted(next.crossing);
    build(bridges.map((n, i) => (i === next.crossing ? next.count : n)), taps, hints + 1);
  }

  if (!started) {
    return (
      <div>
        <p className="mb-3 text-center text-sm text-mute">Practice</p>
        <BridgePractice onDone={() => setPractised(true)} />
        <button
          type="button"
          onClick={start}
          className={`mt-6 w-full rounded-full border py-4 font-semibold ${practised ? "border-fire bg-fire text-night" : "border-edge text-txt"}`}
        >
          Start the real one
        </button>
        <p className="mt-2 text-center text-sm text-mute">{all} islands. The clock starts when you tap.</p>
      </div>
    );
  }

  if (result) {
    return (
      <div>
        <SurfaceDone
          heading={result.partial ? `${done} of ${all} done` : spoken(result.score)}
          tone={result.partial ? "fire" : "gold"}
          onSubmit={() => onDone(result)}
        >
          {result.partial
            ? "You stopped before the end. Anybody who finishes is ahead of you."
            : `Every island is joined up. It took you ${taps} ${taps === 1 ? "tap" : "taps"}.${
                hints > 0 ? ` That is with ${hintTime} added for ${hintCount(hints)}.` : ""
              }`}
        </SurfaceDone>
        <div className="mt-5" aria-hidden>
          <BridgeMap board={board} bridges={bridges} />
        </div>
      </div>
    );
  }

  return (
    <div ref={top}>
      <div className="mb-3 flex items-baseline justify-between text-sm text-mute">
        <p role="status">{`${done} of ${all} islands done`}</p>
        <p>{hints > 0 ? `${hintCount(hints)}, ${hintTime} added` : taps === 1 ? "1 tap" : `${taps} taps`}</p>
      </div>
      <BridgeTable board={board} bridges={bridges} hinted={hinted} says="Get every number down to a tick." onBuild={tapped} />
      <PuzzleButtons
        hintSays={`It puts one place right, and adds ${BRIDGE_HINT_MS / 1000} seconds.`}
        onHint={hint}
        onStop={() => setResult({ score: stoppedShort(Math.max(1, all - done)), secondary: taps, partial: true })}
      />
    </div>
  );
}
