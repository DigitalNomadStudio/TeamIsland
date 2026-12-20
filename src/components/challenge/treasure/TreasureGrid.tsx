import type { TreasureMap } from "@/modules/challenge-engine";

/**
 * The map, drawn. The challenge and its "Show me" both use it. Nothing on it gives away where
 * the directions lead: all it shows is the square they start from.
 */
export function TreasureGrid({
  map,
  dug,
  base,
  picked,
  showBags = false,
  onTap,
}: {
  map: TreasureMap;
  dug: number[];
  /** The last hole, which everybody counts from. */
  base?: number;
  /** The square about to be dug. */
  picked?: number;
  /** Once it's over: where the ones nobody found were. */
  showBags?: boolean;
  onTap?: (square: number) => void;
}) {
  return (
    <div className="grid gap-0.5 rounded-2xl border border-edge bg-[#24506b]/40 p-1.5" style={{ gridTemplateColumns: `repeat(${map.columns}, minmax(0, 1fr))` }}>
      {Array.from({ length: map.columns * map.rows }, (_, at) => {
        const open = dug.includes(at);
        const bag = map.bags.includes(at);
        const look =
          at === base
            ? "z-1 bg-gold text-night ring-3 ring-sand"
            : open
              ? `bg-night text-mute ${bag ? "ring-1 ring-inset ring-gold/60" : ""}`
              : "bg-[#6b5836]";
        const what = `${!open ? "not dug" : bag ? "a bag" : "nothing"}${at === base ? ", count from here" : ""}`;
        const inside = (
          <span key={open ? "dug" : "sand"} aria-hidden className={open ? "count-pop" : "opacity-60"}>
            {open ? (bag ? "💰" : "✕") : showBags && bag ? "💰" : ""}
          </span>
        );
        const square = `flex aspect-square items-center justify-center rounded-md font-bold ${look} ${picked === at ? "outline-3 outline-fire" : ""}`;
        return onTap ? (
          <button
            key={at}
            type="button"
            onClick={() => onTap(at)}
            className={`touch-manipulation ${square}`}
            aria-label={`Row ${Math.floor(at / map.columns) + 1}, column ${(at % map.columns) + 1}: ${what}`}
          >
            {inside}
          </button>
        ) : (
          <span key={at} className={square}>
            {inside}
          </span>
        );
      })}
    </div>
  );
}
