import type { TreasureMap } from "@/modules/challenge-engine";

/**
 * The map, drawn. The challenge and its "Show me" both use it. Everybody sees the square the
 * directions start from. Only whoever dug it sees where the nearest bag is.
 */
export function TreasureGrid({
  map,
  dug,
  base,
  picked,
  secret,
  showBags = false,
  onTap,
}: {
  /** In a season a phone only knows the bags that have come up. */
  map: TreasureMap;
  dug: number[];
  /** The last hole, which everybody counts from. */
  base?: number;
  /** The square about to be dug. */
  picked?: number;
  /** The nearest bag, on the map of whoever just dug and nobody else's. */
  secret?: number;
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
              : at === secret
                ? "z-1 bg-sand ring-3 ring-fire"
                : "bg-[#6b5836]";
        const what = `${!open ? "not dug" : bag ? "a bag" : "nothing"}${at === base ? ", count from here" : ""}${at === secret ? ", the nearest bag, and only you can see it" : ""}`;
        const inside = (
          <span key={open ? "dug" : "sand"} aria-hidden className={open ? "count-pop" : at === secret ? "" : "opacity-60"}>
            {open ? (bag ? "💰" : "✕") : at === secret || (showBags && bag) ? "💰" : ""}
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
