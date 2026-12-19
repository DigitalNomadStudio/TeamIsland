import { crossingsOf, type BridgeBoard } from "@/modules/challenge-engine";
import { BridgeMap } from "../surfaces/BridgeMap";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface BridgeFrame extends Frame {
  bridges: number[];
  /** The crossing the finger is over, and whether it is pressing. */
  finger?: number;
  press?: boolean;
}

const ISLANDS = [
  { column: 0, row: 0, wants: 2 },
  { column: 2, row: 0, wants: 4 },
  { column: 4, row: 0, wants: 1 },
  { column: 2, row: 2, wants: 3 },
  { column: 4, row: 2, wants: 2 },
];

/** A little one: five islands. */
export const BRIDGE_SHOW_BOARD: BridgeBoard = { columns: 5, rows: 3, islands: ISLANDS, crossings: crossingsOf(ISLANDS) };

const between = (a: number, b: number) => BRIDGE_SHOW_BOARD.crossings.findIndex((c) => c.a === a && c.b === b);

/** Where it taps, in order. */
const TAPS = [between(0, 1), between(0, 1), between(1, 3), between(1, 3), between(3, 4), between(2, 4)];

const after = (taps: number): number[] =>
  BRIDGE_SHOW_BOARD.crossings.map((_, i) => TAPS.slice(0, taps).filter((t) => t === i).length);

const SAYS = [
  "Tap between two islands to build a bridge.",
  "Tap again for two. Two is the most.",
  "The number is how many bridges an island needs.",
  "It fills in when it has enough.",
  "Bridges can't cross.",
  "And you have to be able to walk to every island.",
];

export const BRIDGE_FRAMES: BridgeFrame[] = [
  { ms: 2_400, say: "Join up the islands.", bridges: after(0) },
  ...TAPS.flatMap((finger, i): BridgeFrame[] => [
    { ms: 1_300, say: SAYS[i], bridges: after(i), finger },
    { ms: 1_100, say: SAYS[i], bridges: after(i + 1), finger, press: true },
  ]),
  { ms: 2_400, say: "Every number is right, and they're all joined up. That's it!", bridges: after(TAPS.length) },
  { ms: 0, say: "The real board has 20 islands. Quickest wins.", bridges: after(TAPS.length) },
];

export function BridgeShow({ frame }: { frame: BridgeFrame }) {
  const { columns, rows, islands, crossings } = BRIDGE_SHOW_BOARD;
  const { a, b } = crossings[frame.finger ?? TAPS[0]];
  return (
    <div className="relative">
      <BridgeMap board={BRIDGE_SHOW_BOARD} bridges={frame.bridges} />
      <Finger
        left={(((islands[a].column + islands[b].column) / 2 + 0.5) / columns) * 100}
        top={(((islands[a].row + islands[b].row) / 2 + 0.62) / rows) * 100}
        press={frame.press}
        shown={frame.finger !== undefined}
      />
    </div>
  );
}
