"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { nowMs } from "@/modules/game-core";
import {
  ROPE_AREA,
  ROPE_HINT_MS,
  onSand,
  ropeHint,
  ropesCaught,
  stoppedShort,
  type RopeBoard,
  type Spot,
} from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { PuzzleButtons, hintCount, spoken } from "./PuzzleButtons";
import { RopeTangle } from "./RopeTangle";
import { SurfaceDone } from "./SurfaceDone";

/** How far an arrow key moves a knot. */
const NUDGE = 4;
const ARROWS: Record<string, Spot> = {
  ArrowUp: { x: 0, y: -NUDGE },
  ArrowDown: { x: 0, y: NUDGE },
  ArrowLeft: { x: -NUDGE, y: 0 },
  ArrowRight: { x: NUDGE, y: 0 },
};

/**
 * Untangle the Ropes. Hidden until the clock starts, like Carry the Fire. It is over when a
 * knot is let go with nothing crossed, and not halfway through a drag, so that nobody's
 * last move is taken off them.
 */
export function UntangleTheRopes({ board, onDone }: { board: RopeBoard; onDone: (result: SurfaceResult) => void }) {
  const [spots, setSpots] = useState<Spot[]>(board.knots);
  const [started, setStarted] = useState(false);
  const [held, setHeld] = useState<number | undefined>(undefined);
  const [moves, setMoves] = useState(0);
  const [hints, setHints] = useState(0);
  /** The knots the last hint moved, ringed until the next move so they can see what it did. */
  const [hinted, setHinted] = useState<number[]>([]);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef(0);
  /** The knot being dragged, and how far the finger landed from the middle of it. */
  const drag = useRef<{ knot: number; dx: number; dy: number; moved: boolean; spots: Spot[] } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const sand = useRef<HTMLDivElement>(null);

  const caught = ropesCaught(board, spots).size;
  const clear = board.ropes.length - caught;
  const hintTime = spoken(hints * ROPE_HINT_MS);

  function start() {
    // The clock is read here, in a handler, and never in a render.
    startedAt.current = nowMs();
    setStarted(true);
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  }

  /** Leaves the knots where they are, and ends it if that cleared the last rope. */
  function settle(next: Spot[], movesNow: number, hintsNow: number) {
    setSpots(next);
    if (ropesCaught(board, next).size === 0) {
      setResult({ score: nowMs() - startedAt.current + hintsNow * ROPE_HINT_MS, secondary: movesNow });
    }
  }

  function finger(e: PointerEvent<HTMLElement>): Spot {
    const box = (sand.current as HTMLDivElement).getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * ROPE_AREA.wide,
      y: ((e.clientY - box.top) / box.height) * ROPE_AREA.tall,
    };
  }

  function down(knot: number, e: PointerEvent<HTMLElement>) {
    // One at a time. A second finger would leave the first knot hanging.
    if (drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const at = finger(e);
    drag.current = { knot, dx: spots[knot].x - at.x, dy: spots[knot].y - at.y, moved: false, spots };
    setHeld(knot);
    setHinted([]);
  }

  function move(e: PointerEvent<HTMLElement>) {
    const now = drag.current;
    if (!now || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const at = finger(e);
    const to = onSand({ x: at.x + now.dx, y: at.y + now.dy });
    now.spots = now.spots.map((s, i) => (i === now.knot ? to : s));
    now.moved = true;
    setSpots(now.spots);
  }

  function up(e: PointerEvent<HTMLElement>) {
    const now = drag.current;
    if (!now || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    drag.current = null;
    setHeld(undefined);
    if (!now.moved) return;
    setMoves(moves + 1);
    settle(now.spots, moves + 1, hints);
  }

  function key(knot: number, e: KeyboardEvent<HTMLElement>) {
    const by = ARROWS[e.key];
    if (!by) return;
    e.preventDefault();
    setHinted([]);
    setMoves(moves + 1);
    settle(
      spots.map((s, i) => (i === knot ? onSand({ x: s.x + by.x, y: s.y + by.y }) : s)),
      moves + 1,
      hints,
    );
  }

  function hint() {
    const next = ropeHint(board, spots);
    if (!next) return;
    setHints(hints + 1);
    setHinted(next.moved);
    settle(next.spots, moves, hints + 1);
  }

  if (!started) {
    return (
      <div>
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-center text-lg text-txt">
          {board.ropes.length} ropes to untangle. The clock starts when you see them.
        </p>
        <button type="button" onClick={start} className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night">
          Show me the ropes
        </button>
      </div>
    );
  }

  if (result) {
    return (
      <div>
        <SurfaceDone
          heading={result.partial ? `${clear} of ${board.ropes.length} clear` : spoken(result.score)}
          tone={result.partial ? "fire" : "gold"}
          onSubmit={() => onDone(result)}
        >
          {result.partial
            ? "You stopped before the end. Anybody who finishes is ahead of you."
            : `Not one rope crossed. It took you ${moves} ${moves === 1 ? "move" : "moves"}.${
                hints > 0 ? ` That is with ${hintTime} added for ${hintCount(hints)}.` : ""
              }`}
        </SurfaceDone>
        <div className="mt-5" aria-hidden>
          <RopeTangle board={board} spots={spots} />
        </div>
      </div>
    );
  }

  return (
    <div ref={top}>
      <div className="mb-3 flex items-baseline justify-between text-sm text-mute">
        <p role="status">{`${clear} of ${board.ropes.length} ropes clear`}</p>
        <p>{hints > 0 ? `${hintCount(hints)}, ${hintTime} added` : moves === 1 ? "1 move" : `${moves} moves`}</p>
      </div>
      <div ref={sand}>
        <RopeTangle board={board} spots={spots} hinted={hinted} held={held} hold={{ down, move, up, key }} />
      </div>
      <p className="mt-3 text-center text-sm text-mute">Drag a knot. The clock is running.</p>
      <PuzzleButtons
        hintSays={`It clears at least one more rope, and adds ${ROPE_HINT_MS / 1000} seconds.`}
        onHint={hint}
        onStop={() => setResult({ score: stoppedShort(caught), secondary: moves, partial: true })}
      />
    </div>
  );
}
