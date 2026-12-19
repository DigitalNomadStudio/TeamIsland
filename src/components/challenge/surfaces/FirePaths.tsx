import { fireReaches, turnPiece, type FireBoard } from "@/modules/challenge-engine";

/** Up, right, down and left, drawn from the middle of a square that is 40 across. */
const ARMS = ["M20 20V0", "M20 20H40", "M20 20V40", "M20 20H0"];

/**
 * The board, drawn. The challenge and its "Show me" both use it. A lit path is brighter
 * and thicker as well as a different colour, and a lit torch has a flame, so nobody has
 * to tell two colours apart to play.
 */
export function FirePaths({
  board,
  turns,
  hinted = [],
  onTurn,
}: {
  board: FireBoard;
  /** Quarter turns each piece has had since it was dealt. Keeps counting, so it never spins back. */
  turns: number[];
  /** Pieces a hint has put right. They are outlined, and they no longer turn. */
  hinted?: number[];
  /** Left out when there is nothing to tap. */
  onTurn?: (piece: number) => void;
}) {
  const alight = fireReaches(board, board.pieces.map((p, i) => turnPiece(p, turns[i])));

  return (
    <div
      className="grid overflow-hidden rounded-2xl border border-edge bg-night-2"
      style={{ gridTemplateColumns: `repeat(${board.columns}, minmax(0, 1fr))` }}
    >
      {board.pieces.map((piece, i) => {
        const camp = i === board.camp;
        const torch = board.torches.includes(i);
        const lit = alight.has(i);
        const what = camp ? "campfire" : torch ? (lit ? "lit torch" : "torch") : lit ? "lit path" : "path";
        const drawing = (
          <>
            <svg viewBox="0 0 40 40" className="absolute inset-0 size-full" aria-hidden>
              <g
                className="origin-center transition-transform duration-150 motion-reduce:transition-none"
                style={{ transform: `rotate(${turns[i] * 90}deg)` }}
              >
                <path
                  d={ARMS.filter((_, way) => piece & (1 << way)).join("")}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={lit ? 9 : 6}
                  className={lit ? "stroke-fire" : "stroke-mute/50"}
                />
                {lit ? (
                  <path
                    d={ARMS.filter((_, way) => piece & (1 << way)).join("")}
                    fill="none"
                    strokeLinecap="round"
                    strokeWidth={3}
                    className="stroke-gold"
                  />
                ) : null}
              </g>
              {camp ? <circle cx="20" cy="20" r="14" className="fill-night stroke-gold" strokeWidth="2" /> : null}
              {torch ? (
                <circle
                  cx="20"
                  cy="20"
                  r="11"
                  strokeWidth="2"
                  className={lit ? "fill-night stroke-fire" : "fill-night stroke-mute"}
                />
              ) : null}
            </svg>
            {camp || (torch && lit) ? (
              <span className={`relative leading-none ${camp ? "text-2xl" : "text-lg"}`} aria-hidden>
                {camp ? "🏕️" : "🔥"}
              </span>
            ) : null}
          </>
        );
        const fixed = hinted.includes(i);
        const square = `relative flex aspect-square items-center justify-center border-[0.5px] border-edge/60 ${
          fixed ? "bg-gold/15 ring-1 ring-gold/70 ring-inset" : ""
        }`;
        return onTurn ? (
          <button
            key={i}
            type="button"
            onClick={() => onTurn(i)}
            aria-label={`Row ${Math.floor(i / board.columns) + 1}, column ${(i % board.columns) + 1}, ${what}${fixed ? ", put right by a hint" : ""}`}
            aria-disabled={fixed || undefined}
            className={`${square} touch-manipulation focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold`}
          >
            {drawing}
          </button>
        ) : (
          <div key={i} className={square}>
            {drawing}
          </div>
        );
      })}
    </div>
  );
}
