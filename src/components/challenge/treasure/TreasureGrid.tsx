import { squareName, type Clue, type TreasureMap, type Way } from "@/modules/challenge-engine";

export const ARROWS: Record<Way, string> = {
  north: "↑",
  "north-east": "↗",
  east: "→",
  "south-east": "↘",
  south: "↓",
  "south-west": "↙",
  west: "←",
  "north-west": "↖",
};

/** The map, drawn. The challenge and its "Show me" both use it. Every square has its name on it, to say in the chat. */
export function TreasureGrid({
  map,
  dug,
  lit = [],
  picked,
  clue,
  showBags = false,
  onTap,
}: {
  map: TreasureMap;
  dug: number[];
  /** Where somebody says a bag could be. */
  lit?: number[];
  /** The square about to be dug, or sent to somebody. */
  picked?: number;
  /** What your own hole told you. Nobody else's is on your map. */
  clue?: { hole: number } & Pick<Clue, "away" | "way">;
  /** Once it's over: where the ones nobody found were. */
  showBags?: boolean;
  onTap?: (square: number) => void;
}) {
  return (
    <div className="grid gap-0.5 rounded-2xl border border-edge bg-[#24506b]/40 p-1.5" style={{ gridTemplateColumns: `repeat(${map.columns}, minmax(0, 1fr))` }}>
      {Array.from({ length: map.columns * map.rows }, (_, at) => {
        const open = dug.includes(at);
        const bag = map.bags.includes(at);
        const name = squareName(map, at);
        const told = clue?.hole === at ? clue : undefined;
        const look = open
          ? bag
            ? "bg-night ring-2 ring-inset ring-gold text-base"
            : told
              ? "bg-night ring-2 ring-inset ring-fire text-sand text-sm"
              : "bg-night text-mute text-sm"
          : lit.includes(at)
            ? "bg-sand ring-2 ring-inset ring-gold text-night text-xs"
            : "bg-[#6b5836] text-sand/75 text-xs font-normal";
        const what = !open ? "not dug" : bag ? "a bag" : told ? `nothing, ${told.away} away ${told.way}` : "nothing";
        const inside = (
          <span key={open ? "dug" : "sand"} aria-hidden className={open ? "count-pop" : ""}>
            {open ? (bag ? "💰" : told ? `${told.away}${ARROWS[told.way]}` : "✕") : showBags && bag ? <span className="text-base opacity-60">💰</span> : name}
          </span>
        );
        const square = `flex aspect-square items-center justify-center rounded-md font-bold ${look} ${picked === at ? "outline-3 outline-fire" : ""}`;
        return onTap ? (
          <button
            key={at}
            type="button"
            onClick={() => onTap(at)}
            className={`touch-manipulation ${square}`}
            aria-label={`${name}: ${what}${lit.includes(at) ? ", could be here" : ""}`}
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
