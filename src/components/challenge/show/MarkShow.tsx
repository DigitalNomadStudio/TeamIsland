import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface MarkFrame extends Frame {
  /** Where the bar gets to by the end of this moment. It slides there at a steady speed. */
  bar: number;
  /** Half the width of the mark, which sits at 60. */
  half: number;
  moving?: boolean;
  finger?: boolean;
  press?: boolean;
  verdict?: string;
}

const AT = 60;
const SLIDE = "The bar slides across and back.";
const STOP = "Tap Stop when it's over the gold.";
const NARROW = "Every round, the gold gets narrower and the bar gets faster.";
const [WIDE, SLIM] = [11, 5];

export const MARK_FRAMES: MarkFrame[] = [
  { ms: 50, say: SLIDE, bar: 0, half: WIDE, moving: true },
  { ms: 1_800, say: SLIDE, bar: 100, half: WIDE, moving: true },
  { ms: 1_800, say: SLIDE, bar: 0, half: WIDE, moving: true },
  { ms: 1_100, say: STOP, bar: AT, half: WIDE, moving: true, finger: true },
  { ms: 450, say: STOP, bar: AT, half: WIDE, finger: true, press: true, verdict: "Dead on. 10" },
  { ms: 2_400, say: "The closer to the middle, the more points.", bar: AT, half: WIDE, verdict: "Dead on. 10" },
  { ms: 1_200, say: NARROW, bar: AT, half: SLIM },
  { ms: 50, say: NARROW, bar: 0, half: SLIM, moving: true },
  { ms: 1_200, say: NARROW, bar: 100, half: SLIM, moving: true },
  { ms: 350, say: NARROW, bar: 72, half: SLIM, moving: true, finger: true },
  { ms: 450, say: "Miss the gold and that round is worth nothing.", bar: 72, half: SLIM, finger: true, press: true, verdict: "Missed it" },
  { ms: 2_400, say: "Miss the gold and that round is worth nothing.", bar: 72, half: SLIM, verdict: "Missed it" },
  { ms: 0, say: "Ten rounds in a go. You get three goes, and your best one counts.", bar: 72, half: SLIM },
];

export function MarkShow({ frame }: { frame: MarkFrame }) {
  return (
    <>
      <div className="relative h-20 overflow-hidden rounded-2xl border border-edge bg-night-2">
        <div
          className="absolute inset-y-0 border-x border-gold bg-gold/25 transition-all duration-500"
          style={{ left: `${AT - frame.half}%`, width: `${frame.half * 2}%` }}
        />
        <div
          className="absolute inset-y-0 w-1 -translate-x-1/2 bg-fire"
          style={{ left: `${frame.bar}%`, transition: frame.moving ? `left ${frame.ms}ms linear` : "none" }}
        />
      </div>
      <p className="mt-2 h-8 text-center font-display text-2xl text-sand">{frame.verdict}</p>
      <div className="relative mt-1 pb-6">
        <div
          className={`rounded-2xl border py-4 text-center font-display text-2xl transition-transform ${
            frame.moving || frame.press ? "border-fire bg-fire text-night" : "border-gold text-gold"
          } ${frame.press ? "scale-95" : ""}`}
        >
          {frame.moving || frame.press ? "Stop" : "Next round"}
        </div>
        <Finger left={72} top={40} press={frame.press} shown={frame.finger === true} />
      </div>
    </>
  );
}
