import type { MouseEvent, PointerEvent } from "react";
import { bridgesOn, inTheWay, type BridgeBoard } from "@/modules/challenge-engine";

/** A square is ten across in the drawing. */
const SQUARE = 10;
const middle = (n: number) => (n + 0.5) * SQUARE;
/** How far apart the two planks of a double bridge are. */
const SPREAD = 1.5;

/**
 * The islands and bridges, drawn. The challenge and its "Show me" both use it. An island
 * with enough bridges fills in, and one with too many gets a broken edge, so nobody has to
 * tell two colours apart to play.
 */
export function BridgeMap({
  board,
  bridges,
  hinted,
  tap,
}: {
  board: BridgeBoard;
  /** How many bridges are on each crossing. */
  bridges: number[];
  /** The crossing the last hint changed, drawn brighter. */
  hinted?: number;
  /** Left out when there is nothing to tap. */
  tap?: {
    /** The water was tapped. */
    water: (e: MouseEvent<HTMLElement>) => void;
    /** One crossing was chosen, from the keyboard. */
    crossing: (at: number) => void;
    down: (island: number, e: PointerEvent<HTMLElement>) => void;
    up: (e: PointerEvent<HTMLElement>) => void;
  };
}) {
  const { columns, rows, islands, crossings } = board;
  const left = (column: number) => `${((column + 0.5) / columns) * 100}%`;
  const top = (row: number) => `${((row + 0.5) / rows) * 100}%`;
  const ends = crossings.map(({ a, b }) => [islands[a], islands[b]]);

  return (
    <div
      className="relative w-full touch-manipulation rounded-2xl border border-edge bg-night-2 select-none"
      style={{ aspectRatio: `${columns} / ${rows}` }}
      onClick={tap?.water}
    >
      <svg viewBox={`0 0 ${columns * SQUARE} ${rows * SQUARE}`} className="absolute inset-0 size-full" aria-hidden>
        {crossings.map(({ across }, i) => {
          const [from, to] = ends[i];
          const line = { x1: middle(from.column), y1: middle(from.row), x2: middle(to.column), y2: middle(to.row) };
          if (bridges[i] === 0) {
            // Where one could go. Gone once another bridge is in the way.
            return inTheWay(board, i, bridges).length > 0 ? null : (
              <line key={i} {...line} strokeWidth="0.5" strokeDasharray="0.1 2" strokeLinecap="round" className="stroke-mute/60" />
            );
          }
          return (bridges[i] === 1 ? [0] : [-SPREAD, SPREAD]).map((off) => {
            const plank = across ? { ...line, y1: line.y1 + off, y2: line.y2 + off } : { ...line, x1: line.x1 + off, x2: line.x2 + off };
            return (
              <g key={`${i}${off}`}>
                <line {...plank} strokeWidth="1.9" className={hinted === i ? "stroke-sand" : "stroke-gold"} />
                <line {...plank} strokeWidth="1.9" strokeDasharray="0.35 1.6" className="stroke-night/60" />
              </g>
            );
          });
        })}
      </svg>
      {tap
        ? crossings.map((c, i) => {
            const [from, to] = ends[i];
            return (
              <button
                key={i}
                type="button"
                // A finger goes to the water underneath, which knows which of two it was nearer.
                className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline-2 focus-visible:outline-gold"
                style={{ left: left((from.column + to.column) / 2), top: top((from.row + to.row) / 2) }}
                aria-label={`Between row ${from.row + 1}, column ${from.column + 1} and row ${to.row + 1}, column ${to.column + 1}: ${
                  ["no bridge", "one bridge", "two bridges"][bridges[i]]
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  tap.crossing(i);
                }}
              />
            );
          })
        : null}
      {islands.map((island, k) => {
        const has = bridgesOn(board, k, bridges);
        const how =
          has === island.wants
            ? "border-gold bg-gold text-night"
            : has > island.wants
              ? "border-dashed border-fire bg-night text-fire"
              : "border-sand bg-night text-sand";
        return (
          <span
            key={k}
            onPointerDown={tap ? (e) => tap.down(k, e) : undefined}
            onPointerUp={tap?.up}
            // Dragging off an island ends as a click on it. That isn't a tap on the water.
            onClick={(e) => e.stopPropagation()}
            style={{ left: left(island.column), top: top(island.row), width: `${84 / columns}%` }}
            className={`absolute flex aspect-square -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-lg font-bold ${how} ${tap ? "touch-none" : ""}`}
          >
            <span className="sr-only">{`Row ${island.row + 1}, column ${island.column + 1}, wants `}</span>
            {island.wants}
            <span className="sr-only">{`, has ${has}`}</span>
          </span>
        );
      })}
    </div>
  );
}
