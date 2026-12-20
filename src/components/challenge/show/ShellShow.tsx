import type { Find } from "@/modules/challenge-engine";
import { Beach, SPOTS } from "../shells/Beach";
import { BigBandana } from "../shells/Shell";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface ShellFrame extends Frame {
  yours: number[];
  digging?: number;
  find?: Find;
  finger?: number;
  press?: boolean;
  /** Yours is open. */
  open?: boolean;
}

const [FIRST, SECOND, THIRD] = [10, 7, 15];
const MARCUS: Find = { kind: "theirs", name: "Marcus" };
const BOOT: Find = { kind: "junk", what: "An old boot.", picture: "🥾" };

export const SHELL_FRAMES: ShellFrame[] = [
  { ms: 1_500, say: "Your shell is buried here somewhere.", yours: [], finger: FIRST },
  { ms: 700, say: "Dig!", yours: [], finger: FIRST, press: true, digging: FIRST },
  { ms: 2_400, say: "That's Marcus's. It won't open for you.", yours: [FIRST], find: MARCUS },
  { ms: 700, say: "Try somewhere else.", yours: [FIRST], finger: SECOND, press: true, digging: SECOND },
  { ms: 1_700, say: "An old boot!", yours: [FIRST, SECOND], find: BOOT },
  { ms: 700, say: "Keep digging.", yours: [FIRST, SECOND], finger: THIRD, press: true, digging: THIRD },
  { ms: 2_200, say: "That's yours. Crack it open!", yours: [FIRST, SECOND, THIRD], find: { kind: "yours" } },
  { ms: 0, say: "The bandana inside is your tribe.", yours: [FIRST, SECOND, THIRD], open: true },
];

export function ShellShow({ frame }: { frame: ShellFrame }) {
  const at = SPOTS[frame.finger ?? FIRST];
  return (
    <div className="relative">
      <Beach yours={frame.yours} others={[1, 12]} digging={frame.digging} find={frame.find} />
      {frame.open ? (
        <div className="absolute inset-0 grid place-items-center rounded-2xl bg-night/70">
          <BigBandana colour="red" className="w-40" />
        </div>
      ) : null}
      <Finger left={at.x} top={at.y + 5} press={frame.press} shown={frame.finger !== undefined} />
    </div>
  );
}
