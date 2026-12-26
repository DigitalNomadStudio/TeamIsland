import type { SignStyle } from "./signs";

/** What sits in one spot of the phrase. */
export type Tile =
  | { kind: "blank" }
  /** Known, and nobody has photographed it yet. */
  | { kind: "wanted"; letter: string; who?: string }
  /** A pretend player's, drawn like the sign it came off. */
  | { kind: "sign"; letter: string; style: SignStyle }
  /** Cut out of a real photo. */
  | { kind: "photo"; letter: string; src: string };

/** The phrase, a tile to a letter, wrapping between words and never in the middle of one. */
export function PhraseTiles({
  text,
  tiles,
  onTap,
  picked,
}: {
  text: string;
  tiles: Tile[];
  onTap?: (spot: number) => void;
  picked?: number;
}) {
  const words = text.split(" ");
  const longest = Math.max(...words.map((w) => w.length));
  const size = longest > 6 ? "size-10" : "size-12";
  return (
    <div className="flex flex-wrap justify-center gap-x-5 gap-y-3">
      {words.map((word, w) => {
        const from = words.slice(0, w).join("").length;
        return (
          <div key={w} className="flex gap-1">
            {[...word].map((_, i) => {
              const spot = from + i;
              const tile = tiles[spot];
              const face = <Face tile={tile} size={size} picked={picked === spot} />;
              return onTap && tile.kind === "wanted" ? (
                <button key={spot} type="button" onClick={() => onTap(spot)} aria-pressed={picked === spot} aria-label={`Letter ${spot + 1}, ${tile.letter}`}>
                  {face}
                </button>
              ) : (
                <div key={spot}>{face}</div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function Face({ tile, size, picked }: { tile: Tile; size: string; picked: boolean }) {
  if (tile.kind === "photo") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={tile.src} alt={tile.letter} className={`${size} count-pop rounded-md border-2 border-gold object-cover`} />;
  }
  if (tile.kind === "sign") {
    return (
      <span
        className={`${size} count-pop flex items-center justify-center rounded-md border-2 border-white/70 font-[Arial] text-2xl font-bold`}
        style={{ backgroundColor: tile.style.back, color: tile.style.ink }}
      >
        {tile.letter}
      </span>
    );
  }
  return (
    <span className="block">
      <span
        className={`${size} flex items-center justify-center rounded-md border-2 text-2xl font-bold ${picked ? "border-gold bg-gold text-night" : "border-dashed border-mute text-mute"}`}
      >
        {tile.kind === "wanted" ? tile.letter : ""}
      </span>
      {tile.kind === "wanted" && tile.who ? <span className="mt-0.5 block text-center text-[0.6rem] text-mute">{tile.who}</span> : null}
    </span>
  );
}
