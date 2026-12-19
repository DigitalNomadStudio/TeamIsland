"use client";

import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { nowMs } from "@/modules/game-core";
import {
  BRIDGE_HINT_MS,
  allJoined,
  bridgeHint,
  inTheWay,
  islandsDone,
  stoppedShort,
  type BridgeBoard,
} from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { BridgeMap } from "./BridgeMap";
import { PuzzleButtons, hintCount, spoken } from "./PuzzleButtons";
import { SurfaceDone } from "./SurfaceDone";

/** Further than this from where it started, in pixels, and a finger on an island is dragging. */
const DRAG = 18;

const HOW = "Tap between two islands. Tap again for two bridges, and again for none.";
const BLOCKED = "Another bridge is in the way there.";
const APART = "Every number is right, but they aren't all joined up yet.";

/** Build the Bridges. Hidden until the clock starts, like the other two. */
export function BuildTheBridges({ board, onDone }: { board: BridgeBoard; onDone: (result: SurfaceResult) => void }) {
  const [bridges, setBridges] = useState<number[]>(() => board.crossings.map(() => 0));
  const [started, setStarted] = useState(false);
  const [taps, setTaps] = useState(0);
  const [hints, setHints] = useState(0);
  /** The crossing the last hint changed, until the next tap. */
  const [hinted, setHinted] = useState<number | undefined>(undefined);
  const [blocked, setBlocked] = useState(false);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef(0);
  const press = useRef<{ island: number; x: number; y: number } | null>(null);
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

  /** Puts so many bridges on a crossing, and ends it if that joined up the last of them. */
  function build(at: number, count: number, tapsNow: number, hintsNow: number) {
    const next = bridges.map((n, i) => (i === at ? count : n));
    setBridges(next);
    setBlocked(false);
    if (allJoined(board, next)) {
      setResult({ score: nowMs() - startedAt.current + hintsNow * BRIDGE_HINT_MS, secondary: tapsNow });
    }
  }

  /** None, one, two, and round again. */
  function choose(at: number) {
    if (inTheWay(board, at, bridges).length > 0) {
      setBlocked(true);
      return;
    }
    setTaps(taps + 1);
    setHinted(undefined);
    build(at, (bridges[at] + 1) % 3, taps + 1, hints);
  }

  /** Which crossing a tap on the water meant. Where two meet, it goes by which way the tap leans. */
  function water(e: MouseEvent<HTMLElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * board.columns;
    const y = ((e.clientY - box.top) / box.height) * board.rows;
    const column = Math.floor(x);
    const row = Math.floor(y);
    const here = board.crossings.flatMap((c, i) => {
      const [a, b] = [board.islands[c.a], board.islands[c.b]];
      const over = c.across ? a.row === row && column > a.column && column < b.column : a.column === column && row > a.row && row < b.row;
      return over ? [i] : [];
    });
    if (here.length === 0) return;
    const leansAcross = Math.abs(x - column - 0.5) > Math.abs(y - row - 0.5);
    const at =
      here.find((i) => bridges[i] > 0) ??
      (here.length > 1 ? here.find((i) => board.crossings[i].across === leansAcross) : undefined) ??
      here[0];
    choose(at);
  }

  function down(island: number, e: PointerEvent<HTMLElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { island, x: e.clientX, y: e.clientY };
  }

  /** Dragging from an island towards another builds between them too. */
  function up(e: PointerEvent<HTMLElement>) {
    const from = press.current;
    press.current = null;
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG) return;
    const across = Math.abs(dx) > Math.abs(dy);
    const onward = (across ? dx : dy) > 0;
    const at = board.crossings.findIndex((c) => c.across === across && (onward ? c.a : c.b) === from.island);
    if (at !== -1) choose(at);
  }

  function hint() {
    const next = bridgeHint(board, bridges);
    if (!next) return;
    setHints(hints + 1);
    setHinted(next.crossing);
    build(next.crossing, next.count, taps, hints + 1);
  }

  if (!started) {
    return (
      <div>
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-center text-lg text-txt">
          {all} islands to join up. The clock starts when you see them.
        </p>
        <button type="button" onClick={start} className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night">
          Show me the islands
        </button>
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
      <BridgeMap board={board} bridges={bridges} hinted={hinted} tap={{ water, crossing: choose, down, up }} />
      <p aria-live="polite" className={`mt-3 min-h-10 text-center text-sm ${blocked || done === all ? "text-gold" : "text-mute"}`}>
        {blocked ? BLOCKED : done === all ? APART : HOW}
      </p>
      <PuzzleButtons
        hintSays={`It puts one place right, and adds ${BRIDGE_HINT_MS / 1000} seconds.`}
        onHint={hint}
        onStop={() => setResult({ score: stoppedShort(Math.max(1, all - done)), secondary: taps, partial: true })}
      />
    </div>
  );
}
