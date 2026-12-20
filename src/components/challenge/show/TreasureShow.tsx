import { pointsAt, type TreasureMap } from "@/modules/challenge-engine";
import { TreasureGrid } from "../treasure/TreasureGrid";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface TreasureFrame extends Frame {
  dug: number[];
  /** The hole whose squares are lit. */
  hole?: number;
  /** The square the finger is over, and whether it is pressing. */
  finger?: number;
  press?: boolean;
}

/** A little one, with one bag. */
export const TREASURE_SHOW_MAP: TreasureMap = { columns: 5, rows: 4, bags: [8] };

const [FIRST, SECOND, BAG] = [5, 14, 8];

export const TREASURE_FRAMES: TreasureFrame[] = [
  { ms: 2_000, say: "There's a bag buried under here.", dug: [] },
  { ms: 1_400, say: "Tap a square to dig.", dug: [], finger: FIRST },
  { ms: 2_800, say: "3 means the bag is 3 squares away.", dug: [FIRST], hole: FIRST, finger: FIRST, press: true },
  { ms: 2_600, say: "It's under one of the lit squares.", dug: [FIRST], hole: FIRST },
  { ms: 1_600, say: "Now somebody else in your tribe digs.", dug: [FIRST], finger: SECOND },
  { ms: 2_400, say: "2 squares away from this one.", dug: [FIRST, SECOND], hole: SECOND, finger: SECOND, press: true },
  { ms: 2_600, say: "This square was lit both times.", dug: [FIRST, SECOND], hole: SECOND, finger: BAG },
  { ms: 2_200, say: "Got it!", dug: [FIRST, SECOND, BAG], finger: BAG, press: true },
  { ms: 0, say: "First tribe to find every bag wins.", dug: [FIRST, SECOND, BAG] },
];

export function TreasureShow({ frame }: { frame: TreasureFrame }) {
  const { columns, rows } = TREASURE_SHOW_MAP;
  const at = frame.finger ?? FIRST;
  return (
    <div className="relative">
      <TreasureGrid
        map={TREASURE_SHOW_MAP}
        dug={frame.dug}
        lit={frame.hole === undefined ? [] : pointsAt(TREASURE_SHOW_MAP, frame.hole, frame.dug)}
        picked={frame.hole}
      />
      <Finger
        left={(((at % columns) + 0.5) / columns) * 100}
        top={((Math.floor(at / columns) + 0.65) / rows) * 100}
        press={frame.press}
        shown={frame.finger !== undefined}
      />
    </div>
  );
}
