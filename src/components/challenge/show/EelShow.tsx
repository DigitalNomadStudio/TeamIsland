import type { EelPool } from "@/modules/challenge-engine";
import { EelPoolView } from "../surfaces/EelPoolView";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface EelFrame extends Frame {
  gone: number[];
  /** The eel the finger is on. */
  finger?: number;
  press?: boolean;
  stuck?: { eel: number; by: number; go: number };
}

/** A little one: three eels, and the middle one is stuck until the top one goes. */
export const EEL_SHOW_POOL: EelPool = {
  wide: 5,
  tall: 5,
  eels: [
    { cells: [5, 0, 1, 2], way: 1, colour: 0 },
    { cells: [21, 16, 17, 12], way: 0, colour: 1 },
    { cells: [24, 19, 14], way: 0, colour: 2 },
  ],
};

const STUCK = "This one is stuck. There's an eel in front of it.";
const FREE = "This one has a clear way out, so it goes.";
const NOW = "Now there's room for the one behind.";
const OVER = "Empty the pool. A wrong tap adds 10 seconds.";

export const EEL_FRAMES: EelFrame[] = [
  { ms: 2_400, say: "Tap an eel and it swims the way it's facing.", gone: [] },
  { ms: 900, say: STUCK, gone: [], finger: 1 },
  { ms: 300, say: STUCK, gone: [], finger: 1, press: true },
  { ms: 2_000, say: STUCK, gone: [], finger: 1, stuck: { eel: 1, by: 0, go: 0 } },
  { ms: 900, say: FREE, gone: [], finger: 0 },
  { ms: 300, say: FREE, gone: [], finger: 0, press: true },
  { ms: 1_700, say: FREE, gone: [0], finger: 0 },
  { ms: 800, say: NOW, gone: [0], finger: 1 },
  { ms: 300, say: NOW, gone: [0], finger: 1, press: true },
  { ms: 1_400, say: NOW, gone: [0, 1], finger: 1 },
  { ms: 700, say: OVER, gone: [0, 1], finger: 2 },
  { ms: 300, say: OVER, gone: [0, 1], finger: 2, press: true },
  { ms: 0, say: OVER, gone: [0, 1, 2] },
];

export function EelShow({ frame }: { frame: EelFrame }) {
  const { eels, wide, tall } = EEL_SHOW_POOL;
  const at = eels[frame.finger ?? 1].cells.at(-1) as number;
  const gone = new Set(frame.gone);
  return (
    <div className="relative mx-auto max-w-56">
      <EelPoolView pool={EEL_SHOW_POOL} gone={gone} leaving={gone} stuck={frame.stuck} />
      <Finger
        left={(((at % wide) + 0.5) / wide) * 100}
        top={((Math.floor(at / wide) + 0.5) / tall) * 100 + 7}
        press={frame.press}
        shown={frame.finger !== undefined}
      />
    </div>
  );
}
