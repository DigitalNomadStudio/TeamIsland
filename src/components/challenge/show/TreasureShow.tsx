import { clueFrom, type TreasureMap } from "@/modules/challenge-engine";
import { TreasureGrid } from "../treasure/TreasureGrid";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface TreasureFrame extends Frame {
  dug: number[];
  /** Whoever dug last is looking at what it told them. */
  clue?: boolean;
  /** What somebody puts in the tribe chat. */
  chat?: { who: string; text: string };
  finger?: number;
  press?: boolean;
}

/** A little one, with a bag at C2 and one at E2. */
export const TREASURE_SHOW_MAP: TreasureMap = { columns: 5, rows: 4, bags: [7, 9] };

/** B3, then the two bags. */
const [MISS, FIRST, SECOND] = [11, 7, 9];

const YOURS = { who: "You", text: "Somebody dig C2!" };
const THEIRS = { who: "Mia", text: "Got one! Now dig E2." };

export const TREASURE_FRAMES: TreasureFrame[] = [
  { ms: 1_800, say: "Tap a square to dig.", dug: [], finger: MISS },
  { ms: 3_200, say: "Missed. But now you know where a bag is.", dug: [MISS], clue: true, finger: MISS, press: true },
  { ms: 2_600, say: "You can't dig that one yourself.", dug: [MISS], clue: true },
  { ms: 2_600, say: "So tell your tribe.", dug: [MISS], clue: true, chat: YOURS },
  { ms: 2_400, say: "Mia digs it, and up it comes!", dug: [MISS, FIRST], chat: YOURS, finger: FIRST, press: true },
  { ms: 3_000, say: "Now Mia knows where the next one is.", dug: [MISS, FIRST], chat: THEIRS },
  { ms: 2_200, say: "Keep passing it on.", dug: [MISS, FIRST, SECOND], chat: THEIRS, finger: SECOND, press: true },
  { ms: 0, say: "First tribe to find every bag wins.", dug: [MISS, FIRST, SECOND] },
];

export function TreasureShow({ frame }: { frame: TreasureFrame }) {
  const { columns, rows } = TREASURE_SHOW_MAP;
  const at = frame.finger ?? MISS;
  const hole = frame.dug[frame.dug.length - 1];
  const clue = frame.clue ? clueFrom(TREASURE_SHOW_MAP, hole, frame.dug) : null;
  return (
    <div>
      <div className="relative">
        <TreasureGrid
          map={TREASURE_SHOW_MAP}
          dug={frame.dug}
          lit={clue?.squares}
          clue={clue ? { hole, away: clue.away, way: clue.way } : undefined}
        />
        <Finger
          left={(((at % columns) + 0.5) / columns) * 100}
          top={((Math.floor(at / columns) + 0.65) / rows) * 100}
          press={frame.press}
          shown={frame.finger !== undefined}
        />
      </div>
      <p className={`mt-2 rounded-xl border border-edge bg-night p-2 text-sm text-txt ${frame.chat ? "" : "invisible"}`}>
        <span className="font-semibold text-gold">{frame.chat?.who ?? "You"}:</span> {frame.chat?.text ?? "…"}
      </p>
    </div>
  );
}
