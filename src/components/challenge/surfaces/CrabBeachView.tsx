import type { CrabBeach } from "@/modules/challenge-engine";

/** Nine sands, one to a patch. The thick lines say the same thing, for anybody who can't tell two of them apart. */
const SANDS = ["#f1d08a", "#8fc7c2", "#e79a78", "#b5c98a", "#c9a9d6", "#f4efe0", "#8fb0dc", "#d8a24a", "#b9a58c"];
const INK = "#2a1d0e";

/**
 * The beach, drawn. The challenge and its "Show me" both use it.
 */
export function CrabBeachView({
  beach: { side, patches },
  found,
  crossed,
  wrong,
  onTap,
}: {
  beach: Pick<CrabBeach, "side" | "patches">;
  found: readonly number[];
  crossed: ReadonlySet<number>;
  /** The square just dug with nothing in it. */
  wrong?: { at: number; go: number } | null;
  onTap?: (at: number) => void;
}) {
  const edge = (a: number, b: number, inside: boolean) =>
    !inside || patches[a] !== patches[b] ? `3px solid ${INK}` : `1px solid ${INK}40`;

  return (
    <div
      className="grid w-full touch-manipulation overflow-hidden rounded-xl select-none"
      style={{ gridTemplateColumns: `repeat(${side}, minmax(0, 1fr))`, border: `2px solid ${INK}` }}
    >
      {patches.map((patch, c) => {
        const row = Math.floor(c / side);
        const col = c % side;
        const crab = found.includes(c);
        const cross = !crab && crossed.has(c);
        const says = `Row ${row + 1}, column ${col + 1}, patch ${patch + 1}, ${crab ? "a crab" : cross ? "crossed out" : "nothing yet"}`;
        const dug = wrong?.at === c;
        const look = {
          backgroundColor: SANDS[patch],
          borderRight: col < side - 1 ? edge(c, c + 1, true) : undefined,
          borderBottom: row < side - 1 ? edge(c, c + side, true) : undefined,
          color: INK,
          fontSize: `${(crab ? 68 : 46) / side}cqw`,
        };
        const inside = (
          <span key={dug ? wrong.go : "still"} className={crab ? "crab-up" : dug ? "crab-none" : undefined} aria-hidden>
            {crab ? "🦀" : cross ? "✕" : ""}
          </span>
        );
        const shape = `flex aspect-square min-h-0 min-w-0 items-center justify-center overflow-hidden leading-none ${cross ? "font-bold" : ""}`;
        return onTap ? (
          <button key={c} type="button" aria-label={says} onClick={() => onTap(c)} className={`${shape} focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-night`} style={look}>
            {inside}
          </button>
        ) : (
          <span key={c} className={shape} style={look}>
            {inside}
          </span>
        );
      })}
    </div>
  );
}
