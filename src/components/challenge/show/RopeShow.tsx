import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface RopeFrame extends Frame {
  clock: string;
  holding?: boolean;
  finger?: boolean;
  /** How many of the others have let go. */
  gone: number;
  over?: boolean;
}

const HOLD = "Press and hold. Don't let go.";
const WATCH = "Underneath, you can watch the others drop out.";
const OVER = "Lift your finger, or leave the app, and your go is over.";

export const ROPE_FRAMES: RopeFrame[] = [
  { ms: 1_200, say: HOLD, clock: "0:00", gone: 0 },
  { ms: 800, say: HOLD, clock: "0:00", gone: 0, finger: true },
  { ms: 1_000, say: HOLD, clock: "0:01", gone: 0, finger: true, holding: true },
  { ms: 1_000, say: HOLD, clock: "0:02", gone: 0, finger: true, holding: true },
  { ms: 1_300, say: WATCH, clock: "1:14", gone: 1, finger: true, holding: true },
  { ms: 1_300, say: WATCH, clock: "3:40", gone: 2, finger: true, holding: true },
  { ms: 2_400, say: "Last one holding wins.", clock: "5:02", gone: 3, finger: true, holding: true },
  { ms: 0, say: OVER, clock: "5:02", gone: 3, over: true },
];

const OTHERS = [
  { name: "Dek", at: "4:58" },
  { name: "Rosa", at: "3:21" },
  { name: "Mia", at: "1:09" },
];

export function RopeShow({ frame }: { frame: RopeFrame }) {
  return (
    <>
      <div className="relative">
        <div
          className={`flex h-28 flex-col items-center justify-center rounded-2xl border-2 transition ${
            frame.holding ? "border-gold bg-gold/15 shadow-[0_0_30px_var(--color-fire)]" : "border-edge bg-night-2"
          }`}
        >
          <span className="font-display text-4xl text-sand tabular-nums">{frame.clock}</span>
          <span className="text-xs text-mute">{frame.holding ? "Keep holding" : frame.over ? "Your go is over" : "Press and hold"}</span>
        </div>
        <Finger left={78} top={50} press={frame.holding} shown={frame.finger === true} />
      </div>
      <ul className="mt-3 space-y-1.5 rounded-xl border border-edge bg-night-2 p-3 text-sm">
        {OTHERS.map((o, i) => {
          const out = i >= OTHERS.length - frame.gone;
          return (
            <li key={o.name} className={`flex items-center justify-between ${out ? "text-mute line-through" : "text-txt"}`}>
              <span>{o.name}</span>
              {out ? <span className="tabular-nums">{o.at}</span> : <span className="size-2 rounded-full bg-leaf" />}
            </li>
          );
        })}
      </ul>
    </>
  );
}
