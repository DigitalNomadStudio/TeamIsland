import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface TargetFrame extends Frame {
  clock?: string;
  /** Messages that have come in. */
  chat?: number;
  pick?: string;
  /** Who the finger is over. */
  finger?: number;
  press?: boolean;
  /** The count is being read out, this many rows of it. */
  count?: number;
}

const TALK = "You get an hour. Talk to your friends, make deals, tell lies.";
const PICK = "Pick one person to target.";
const CHANGE = "Change your mind right up to the end.";
const COUNT = "Then the app counts them up. It never says who picked who.";

export const TARGET_FRAMES: TargetFrame[] = [
  { ms: 2_800, say: "No warning. It just drops, on the day of tribal council.", clock: "60 min left" },
  { ms: 1_600, say: TALK, clock: "52 min left", chat: 1 },
  { ms: 2_000, say: TALK, clock: "41 min left", chat: 2 },
  { ms: 800, say: PICK, clock: "30 min left", chat: 2, finger: 1 },
  { ms: 1_600, say: PICK, clock: "30 min left", chat: 2, finger: 1, press: true, pick: "Dek" },
  { ms: 800, say: CHANGE, clock: "9 min left", chat: 2, finger: 2, pick: "Dek" },
  { ms: 1_800, say: CHANGE, clock: "8 min left", chat: 2, finger: 2, press: true, pick: "Rosa" },
  { ms: 1_400, say: COUNT, count: 1 },
  { ms: 1_400, say: COUNT, count: 2 },
  { ms: 1_600, say: COUNT, count: 3 },
  { ms: 0, say: "Rosa starts council tonight with one vote already against them.", count: 3 },
];

const NAMES = ["Mia", "Dek", "Rosa", "Tane"];
const CHAT = [
  { from: "Mia", text: "Let's all pick Dek." },
  { from: "Dek", text: "Pick Rosa and I'm on your side." },
];
const COUNTS = [
  { who: "Mia and Tane", n: "nobody" },
  { who: "Dek", n: "2 people" },
  { who: "Rosa", n: "4 people" },
];

export function TargetShow({ frame }: { frame: TargetFrame }) {
  if (frame.count !== undefined) {
    return (
      <div className="flex min-h-72 flex-col justify-center gap-2">
        {COUNTS.slice(0, frame.count).map((c, i) => (
          <div
            key={c.who}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 ${i === 2 ? "border-fire bg-fire/15 text-sand" : "border-edge bg-night-2 text-txt"}`}
          >
            <span className="font-semibold">
              {i === 2 ? "🎯 " : ""}
              {c.who}
            </span>
            <span className="text-sm text-mute">{c.n}</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="min-h-72">
      <p className="text-center font-semibold text-gold tabular-nums">{frame.clock}</p>
      <div className="relative mt-2 grid grid-cols-2 gap-2">
        {NAMES.map((name) => (
          <div
            key={name}
            className={`rounded-xl border py-3 text-center font-semibold transition ${
              name === frame.pick ? "border-fire bg-fire text-night" : "border-edge bg-night-2 text-sand"
            }`}
          >
            {name}
          </div>
        ))}
        <Finger
          left={(frame.finger ?? 0) % 2 === 1 ? 75 : 25}
          top={(frame.finger ?? 0) > 1 ? 78 : 26}
          press={frame.press}
          shown={frame.finger !== undefined}
        />
      </div>
      <div className="mt-4 space-y-2">
        {CHAT.slice(0, frame.chat ?? 0).map((c) => (
          <p key={c.from} className="rounded-xl border border-edge bg-night-2 px-3 py-2 text-sm text-txt">
            <span className="text-gold">{c.from}:</span> {c.text}
          </p>
        ))}
      </div>
    </div>
  );
}
