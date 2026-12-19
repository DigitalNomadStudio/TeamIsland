import type { KeyboardEvent, PointerEvent } from "react";
import { ROPE_AREA, ropesCaught, type RopeBoard, type Spot } from "@/modules/challenge-engine";

/**
 * The knots and ropes, drawn. The challenge and its "Show me" both use it. A rope that is
 * clear is thicker and solid as well as gold, and a crossed one is thin and dashed, so
 * nobody has to tell two colours apart to play.
 */
export function RopeTangle({
  board,
  spots,
  hinted = [],
  held,
  hold,
}: {
  board: RopeBoard;
  /** Where each knot is now. */
  spots: Spot[];
  /** Knots the last hint moved, ringed so they can be seen. */
  hinted?: number[];
  /** The knot under the finger. */
  held?: number;
  /** Left out when there is nothing to move. */
  hold?: {
    down: (knot: number, e: PointerEvent<HTMLElement>) => void;
    move: (e: PointerEvent<HTMLElement>) => void;
    up: (e: PointerEvent<HTMLElement>) => void;
    key: (knot: number, e: KeyboardEvent<HTMLElement>) => void;
  };
}) {
  const caught = ropesCaught(board, spots);
  // Clear ones last, so they lie on top of the mess.
  const order = board.ropes.map((_, i) => i).sort((a, b) => Number(caught.has(b)) - Number(caught.has(a)));

  return (
    <div
      className="relative w-full rounded-2xl border border-edge bg-night-2 select-none"
      style={{ aspectRatio: `${ROPE_AREA.wide} / ${ROPE_AREA.tall}` }}
    >
      <svg viewBox={`0 0 ${ROPE_AREA.wide} ${ROPE_AREA.tall}`} className="absolute inset-0 size-full" aria-hidden>
        {order.map((i) => {
          const [a, b] = board.ropes[i].map((k) => spots[k]);
          const line = { x1: a.x, y1: a.y, x2: b.x, y2: b.y, strokeLinecap: "round" as const };
          return caught.has(i) ? (
            <line key={i} {...line} strokeWidth="0.9" strokeDasharray="2.4 1.8" className="stroke-mute" />
          ) : (
            <g key={i}>
              <line {...line} strokeWidth="2.2" className="stroke-gold" />
              <line {...line} strokeWidth="2.2" strokeDasharray="0.4 2.6" strokeLinecap="butt" className="stroke-night/60" />
            </g>
          );
        })}
      </svg>
      {spots.map((s, k) => {
        const on = board.ropes.flatMap((r, i) => (r.includes(k) ? [i] : []));
        const clear = on.every((i) => !caught.has(i));
        const ringed = hinted.includes(k);
        const place = { left: `${(s.x / ROPE_AREA.wide) * 100}%`, top: `${(s.y / ROPE_AREA.tall) * 100}%` };
        const knot = (
          <span
            className={`block rounded-full border-2 ${held === k ? "size-8" : "size-5.5"} ${
              clear ? "border-night bg-gold" : "border-night bg-sand"
            } ${ringed ? "ring-2 ring-sand ring-offset-2 ring-offset-night-2" : ""}`}
          />
        );
        const spot = "absolute flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full";
        return hold ? (
          <button
            key={k}
            type="button"
            aria-label={`Knot ${k + 1}, ${on.filter((i) => caught.has(i)).length} of its ${on.length} ropes crossed${ringed ? ", just moved by a hint" : ""}`}
            onPointerDown={(e) => hold.down(k, e)}
            onPointerMove={hold.move}
            onPointerUp={hold.up}
            onPointerCancel={hold.up}
            onKeyDown={(e) => hold.key(k, e)}
            onContextMenu={(e) => e.preventDefault()}
            style={place}
            className={`${spot} ${held === k ? "z-10" : ""} touch-none focus-visible:outline-2 focus-visible:outline-gold cursor-grab`}
          >
            {knot}
          </button>
        ) : (
          <span key={k} style={place} className={spot}>
            {knot}
          </span>
        );
      })}
    </div>
  );
}
