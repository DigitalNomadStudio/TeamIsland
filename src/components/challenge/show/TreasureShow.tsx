import { directions, type TreasureMap } from "@/modules/challenge-engine";
import { Compass } from "../treasure/Compass";
import { TreasureGrid } from "../treasure/TreasureGrid";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface TreasureFrame extends Frame {
  dug: number[];
  /** The nearest bag, while whoever dug is the one looking. */
  secret?: number;
  /** What somebody puts in the tribe chat. */
  chat?: { who: string; text: string };
  finger?: number;
  press?: boolean;
}

/** A little one, with two bags. */
export const TREASURE_SHOW_MAP: TreasureMap = { columns: 5, rows: 4, bags: [8, 18] };

/** A miss, then the two bags. */
const [MISS, FIRST, SECOND] = [16, 8, 18];
/** Between them, for the finger to count through. */
const HALFWAY = 12;

const YOURS = { who: "You", text: `It's ${directions(TREASURE_SHOW_MAP, MISS, FIRST)}!` };
const THEIRS = { who: "Mia", text: `Got one! Now ${directions(TREASURE_SHOW_MAP, FIRST, SECOND)}.` };

export const TREASURE_FRAMES: TreasureFrame[] = [
  { ms: 1_800, say: "Tap a square to dig.", dug: [], finger: MISS },
  { ms: 2_800, say: "Missed. But now you can see a bag.", dug: [MISS], secret: FIRST, finger: MISS, press: true },
  { ms: 3_000, say: "Nobody else can. Tell them the way.", dug: [MISS], secret: FIRST, chat: YOURS },
  { ms: 1_300, say: "Mia counts from the gold square.", dug: [MISS], chat: YOURS, finger: MISS },
  { ms: 900, say: "Mia counts from the gold square.", dug: [MISS], chat: YOURS, finger: HALFWAY },
  { ms: 1_100, say: "Mia counts from the gold square.", dug: [MISS], chat: YOURS, finger: FIRST },
  { ms: 2_400, say: "Up it comes! Now this square is gold.", dug: [MISS, FIRST], finger: FIRST, press: true },
  { ms: 3_000, say: "Now Mia can see the next one.", dug: [MISS, FIRST], secret: SECOND, chat: THEIRS },
  { ms: 2_200, say: "First tribe to find every bag wins.", dug: [MISS, FIRST, SECOND], chat: THEIRS, finger: SECOND, press: true },
  { ms: 0, say: "First tribe to find every bag wins.", dug: [MISS, FIRST, SECOND] },
];

export function TreasureShow({ frame }: { frame: TreasureFrame }) {
  const { columns, rows } = TREASURE_SHOW_MAP;
  const at = frame.finger ?? MISS;
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <p className={`flex-1 rounded-xl border border-edge bg-night p-2 text-sm text-txt ${frame.chat ? "" : "invisible"}`}>
          <span className="font-semibold text-gold">{frame.chat?.who ?? "You"}:</span> {frame.chat?.text ?? "…"}
        </p>
        <Compass className="w-20 shrink-0" />
      </div>
      <div className="relative">
        <TreasureGrid map={TREASURE_SHOW_MAP} dug={frame.dug} base={frame.dug[frame.dug.length - 1]} secret={frame.secret} />
        <Finger
          left={(((at % columns) + 0.5) / columns) * 100}
          top={((Math.floor(at / columns) + 0.65) / rows) * 100}
          press={frame.press}
          shown={frame.finger !== undefined}
        />
      </div>
    </div>
  );
}
