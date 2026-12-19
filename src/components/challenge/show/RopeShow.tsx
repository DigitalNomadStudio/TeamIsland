import { ROPE_AREA, type RopeBoard, type Spot } from "@/modules/challenge-engine";
import { RopeTangle } from "../surfaces/RopeTangle";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface RopeFrame extends Frame {
  spots: Spot[];
  /** The knot the finger has hold of. */
  finger?: number;
  press?: boolean;
}

/** A little one: five knots and six ropes. Two knots need moving. */
export const ROPE_SHOW_BOARD: RopeBoard = {
  knots: [{ x: 18, y: 18 }, { x: 82, y: 18 }, { x: 82, y: 98 }, { x: 18, y: 98 }, { x: 50, y: 14 }],
  home: [],
  ropes: [[0, 2], [2, 1], [1, 3], [3, 0], [4, 2], [4, 3]],
};

/** Which knot goes where, in order. */
const DRAGS: { knot: number; to: Spot }[] = [
  { knot: 2, to: { x: 40, y: 38 } },
  { knot: 4, to: { x: 34, y: 64 } },
];
const STEPS = 10;

function dragged(drag: number, along: number): Spot[] {
  return ROPE_SHOW_BOARD.knots.map((from, k) => {
    const i = DRAGS.findIndex((d) => d.knot === k);
    const done = i === -1 || i > drag ? 0 : i < drag ? 1 : along;
    const to = i === -1 ? from : DRAGS[i].to;
    return { x: from.x + (to.x - from.x) * done, y: from.y + (to.y - from.y) * done };
  });
}

const OVER = dragged(DRAGS.length, 0);

export const ROPE_FRAMES: RopeFrame[] = [
  { ms: 2_400, say: "The ropes are in a tangle. Crossed ones are thin.", spots: dragged(0, 0) },
  ...DRAGS.flatMap(({ knot }, d): RopeFrame[] => {
    const say = d === 0 ? "Drag a knot, and its ropes come with it." : "A rope goes thick and gold once it's clear.";
    return [
      { ms: 800, say, spots: dragged(d, 0), finger: knot },
      ...Array.from({ length: STEPS }, (_, i) => ({ ms: 90, say, spots: dragged(d, (i + 1) / STEPS), finger: knot, press: true })),
      { ms: 1_300, say, spots: dragged(d, 1), finger: knot },
    ];
  }),
  { ms: 2_400, say: "Not one rope crossed. That's it!", spots: OVER },
  { ms: 0, say: "The real tangle is a lot bigger. Quickest wins.", spots: OVER },
];

export function RopeShow({ frame }: { frame: RopeFrame }) {
  const at = frame.spots[frame.finger ?? DRAGS[0].knot];
  return (
    <div className="relative mx-auto max-w-56">
      <RopeTangle board={ROPE_SHOW_BOARD} spots={frame.spots} held={frame.press ? frame.finger : undefined} />
      <Finger
        left={(at.x / ROPE_AREA.wide) * 100}
        top={(at.y / ROPE_AREA.tall) * 100 + 7}
        press={frame.press}
        shown={frame.finger !== undefined}
      />
    </div>
  );
}
