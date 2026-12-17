import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface CrabFrame extends Frame {
  /** Where the finger is, in per cent. None once it has lifted. */
  at?: [x: number, y: number];
  crab?: [x: number, y: number];
  clock: string;
  caught: number;
  over?: boolean;
}

const DOWN = "Put a finger down, and keep it down.";
const SLIDE = "A crab pops up. Slide onto it and it goes home.";
const FASTER = "Then there's another one, and they get faster.";
const OVER = "Miss one, or lift your finger, and that go is over.";

export const CRAB_FRAMES: CrabFrame[] = [
  { ms: 2_000, say: DOWN, at: [50, 50], clock: "0.0", caught: 0 },
  { ms: 1_200, say: SLIDE, at: [50, 50], crab: [22, 28], clock: "0.6", caught: 0 },
  { ms: 700, say: SLIDE, at: [22, 28], crab: [22, 28], clock: "1.4", caught: 0 },
  { ms: 900, say: SLIDE, at: [22, 28], crab: [78, 38], clock: "1.8", caught: 1 },
  { ms: 600, say: FASTER, at: [78, 38], crab: [78, 38], clock: "2.6", caught: 1 },
  { ms: 600, say: FASTER, at: [78, 38], crab: [30, 76], clock: "3.0", caught: 2 },
  { ms: 450, say: FASTER, at: [30, 76], crab: [30, 76], clock: "3.6", caught: 2 },
  { ms: 450, say: FASTER, at: [30, 76], crab: [74, 74], clock: "3.9", caught: 3 },
  { ms: 400, say: FASTER, at: [74, 74], crab: [74, 74], clock: "4.4", caught: 3 },
  { ms: 700, say: OVER, at: [74, 74], crab: [24, 24], clock: "31.0", caught: 24 },
  { ms: 2_600, say: OVER, at: [56, 56], clock: "31.4", caught: 24, over: true },
  { ms: 0, say: "You get three goes. Your longest one counts.", clock: "31.4", caught: 24 },
];

export function CrabShow({ frame }: { frame: CrabFrame }) {
  return (
    <div className="mx-auto max-w-60">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-2xl text-sand tabular-nums">{frame.clock}</span>
        <span className="text-sm text-mute">{frame.caught} sent home</span>
      </div>
      <div
        className={`relative mt-1 aspect-square rounded-2xl border-2 transition ${frame.over ? "border-fire bg-fire/10" : "border-gold bg-gold/10"}`}
      >
        {frame.crab ? (
          <span
            className="absolute flex size-[26%] -translate-1/2 items-center justify-center rounded-full border-2 border-gold bg-night/60 text-4xl"
            style={{ left: `${frame.crab[0]}%`, top: `${frame.crab[1]}%` }}
          >
            🦀
          </span>
        ) : null}
        <Finger left={frame.at?.[0] ?? 50} top={frame.at?.[1] ?? 50} shown={frame.at !== undefined} />
      </div>
    </div>
  );
}
