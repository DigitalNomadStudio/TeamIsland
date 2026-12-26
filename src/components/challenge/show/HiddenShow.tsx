import { crabRulesOut, type CrabBeach } from "@/modules/challenge-engine";
import { CrabBeachView } from "../surfaces/CrabBeachView";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface HiddenFrame extends Frame {
  found: number[];
  crossed?: number[];
  finger?: number;
  press?: boolean;
}

/** A little one, four by four. The second patch is one square, so that is the place to start. */
export const HIDDEN_SHOW_BEACH: CrabBeach = {
  side: 4,
  patches: [0, 0, 1, 2, 0, 0, 2, 2, 0, 3, 3, 2, 3, 3, 3, 2],
  crabs: [2, 4, 11, 13],
};

const START = "This patch is one square, so the crab is there. Tap to cross it out, tap again to dig.";
const RULES = "A crab rules out its row, its column, its colour and all round it.";
const NEXT = "Look at what's left. This row has one place for a crab.";
const ON = "Every crab you find shows you the next.";

export const HIDDEN_FRAMES: HiddenFrame[] = [
  { ms: 2_600, say: "Every colour hides one crab.", found: [] },
  { ms: 1_400, say: START, found: [], finger: 2 },
  { ms: 300, say: START, found: [], finger: 2, press: true },
  { ms: 900, say: START, found: [], crossed: [2], finger: 2 },
  { ms: 300, say: START, found: [], crossed: [2], finger: 2, press: true },
  { ms: 3_200, say: RULES, found: [2] },
  { ms: 1_600, say: NEXT, found: [2], finger: 4 },
  { ms: 300, say: NEXT, found: [2], finger: 4, press: true },
  { ms: 1_600, say: NEXT, found: [2, 4], finger: 4 },
  { ms: 1_000, say: ON, found: [2, 4], finger: 11 },
  { ms: 1_000, say: ON, found: [2, 4, 11], finger: 13 },
  { ms: 1_600, say: ON, found: [2, 4, 11, 13] },
  { ms: 0, say: "Find them all. A wrong dig adds 20 seconds.", found: [2, 4, 11, 13] },
];

export function HiddenShow({ frame }: { frame: HiddenFrame }) {
  const { side } = HIDDEN_SHOW_BEACH;
  const at = frame.finger ?? 2;
  const crossed = new Set([...(frame.crossed ?? []), ...frame.found.flatMap((c) => crabRulesOut(HIDDEN_SHOW_BEACH, c))]);
  return (
    <div className="@container relative mx-auto max-w-56">
      <CrabBeachView beach={HIDDEN_SHOW_BEACH} found={frame.found} crossed={crossed} />
      <Finger
        left={(((at % side) + 0.5) / side) * 100}
        top={((Math.floor(at / side) + 0.5) / side) * 100 + 9}
        press={frame.press}
        shown={frame.finger !== undefined}
      />
    </div>
  );
}
