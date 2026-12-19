import type { FireBoard } from "@/modules/challenge-engine";
import { FirePaths } from "../surfaces/FirePaths";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface FireFrame extends Frame {
  turns: number[];
  /** The piece the finger is over, and whether it is pressing. */
  finger?: number;
  press?: boolean;
}

/** A little one, three by three, with the campfire in the middle and five torches. */
export const FIRE_SHOW_BOARD: FireBoard = {
  columns: 3,
  rows: 3,
  camp: 4,
  torches: [0, 3, 5, 6, 8],
  pieces: [2, 7, 3, 1, 13, 1, 2, 14, 8],
};

const MIXED = "The campfire is in the middle. The torches are out.";
const TURN = "Tap a piece and it turns.";
const JOIN = "Join the paths, and the fire runs along them.";

/** Which pieces get tapped, in order. Between them they light all five. */
const TAPS = [3, 1, 2, 2, 7, 7];

function after(taps: number): number[] {
  return FIRE_SHOW_BOARD.pieces.map((_, i) => TAPS.slice(0, taps).filter((t) => t === i).length);
}

export const FIRE_FRAMES: FireFrame[] = [
  { ms: 2_400, say: MIXED, turns: after(0) },
  ...TAPS.flatMap((finger, i): FireFrame[] => {
    const say = i === 0 ? TURN : JOIN;
    return [
      { ms: 750, say, turns: after(i), finger },
      { ms: 650, say, turns: after(i + 1), finger, press: true },
    ];
  }),
  { ms: 2_400, say: "Every torch is lit. That's it!", turns: after(TAPS.length) },
  { ms: 0, say: "The real board is a lot bigger. Quickest wins.", turns: after(TAPS.length) },
];

export function FireShow({ frame }: { frame: FireFrame }) {
  const at = frame.finger ?? TAPS[0];
  return (
    <div className="relative mx-auto max-w-60">
      <FirePaths board={FIRE_SHOW_BOARD} turns={frame.turns} />
      <Finger
        left={((at % 3) + 0.5) * (100 / 3)}
        top={(Math.floor(at / 3) + 0.7) * (100 / 3)}
        press={frame.press}
        shown={frame.finger !== undefined}
      />
    </div>
  );
}
