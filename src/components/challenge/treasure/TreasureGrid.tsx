import { bagIsAway, type TreasureMap } from "@/modules/challenge-engine";

/** Hot to cold, so the colour says it too. The number is always there for anybody who can't tell them apart. */
function heat(away: number): string {
  if (away === 1) return "bg-fire text-night";
  if (away === 2) return "bg-gold text-night";
  if (away === 3) return "bg-[#8a7a4a] text-night";
  return "bg-[#24506b] text-sand";
}

/** The map, drawn. The challenge and its "Show me" both use it. */
export function TreasureGrid({
  map,
  dug,
  lit = [],
  picked,
  showBags = false,
  onTap,
}: {
  map: TreasureMap;
  dug: number[];
  /** Where the hole being looked at says a bag could be. */
  lit?: number[];
  /** The square about to be dug, or the hole being looked at. */
  picked?: number;
  /** Once it's over: where the ones nobody found were. */
  showBags?: boolean;
  onTap?: (square: number) => void;
}) {
  return (
    <div className="grid gap-0.5 rounded-2xl border border-edge bg-[#24506b]/40 p-1.5" style={{ gridTemplateColumns: `repeat(${map.columns}, minmax(0, 1fr))` }}>
      {Array.from({ length: map.columns * map.rows }, (_, at) => {
        const open = dug.includes(at);
        const away = open ? bagIsAway(map, at, dug) : null;
        const bag = map.bags.includes(at);
        const look = !open
          ? lit.includes(at)
            ? "bg-sand ring-2 ring-inset ring-gold"
            : "bg-[#6b5836]"
          : bag
            ? "bg-night ring-2 ring-inset ring-gold"
            : away === null
              ? "bg-night"
              : heat(away);
        const what = !open ? "not dug" : bag ? "a bag" : away === null ? "nothing" : `${away} away`;
        const inside = (
          <span key={open ? (away ?? "x") : "sand"} aria-hidden className={open ? "count-pop" : "opacity-40"}>
            {open ? (bag ? "💰" : away) : showBags && bag ? "💰" : ""}
          </span>
        );
        const square = `flex aspect-square items-center justify-center rounded-md text-base font-bold ${look} ${picked === at ? "outline-3 outline-txt" : ""}`;
        return onTap ? (
          <button
            key={at}
            type="button"
            onClick={() => onTap(at)}
            className={`touch-manipulation ${square}`}
            aria-label={`Row ${Math.floor(at / map.columns) + 1}, column ${(at % map.columns) + 1}: ${what}${lit.includes(at) ? ", could be here" : ""}`}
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
