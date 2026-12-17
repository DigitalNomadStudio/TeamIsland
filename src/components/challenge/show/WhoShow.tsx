import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface WhoFrame extends Frame {
  part: 1 | 2;
  /** Part one: how much of the answer has been typed. */
  typed?: string;
  finger?: boolean;
  press?: boolean;
  right?: boolean;
}

const PICK = "Pick a question. Once it's yours, nobody else can have it.";
const LIE = "Answer it. Tell the truth, or don't.";
const GUESS = "Now everybody's answers come back with no names. Who said it?";

export const WHO_FRAMES: WhoFrame[] = [
  { ms: 2_400, say: PICK, part: 1 },
  { ms: 900, say: PICK, part: 1, finger: true },
  { ms: 600, say: PICK, part: 1, finger: true, press: true },
  { ms: 700, say: LIE, part: 1, typed: "" },
  { ms: 500, say: LIE, part: 1, typed: "Croc" },
  { ms: 2_400, say: LIE, part: 1, typed: "Crocodile" },
  { ms: 3_200, say: GUESS, part: 2 },
  { ms: 900, say: GUESS, part: 2, finger: true },
  { ms: 600, say: GUESS, part: 2, finger: true, press: true },
  { ms: 2_400, say: "Got it. Most right wins.", part: 2, right: true },
  { ms: 0, say: "You answer three questions. Then the quiz is on everybody else's.", part: 2, right: true },
];

const QUESTIONS = [
  { asks: "What food can't you stand?", taken: true },
  { asks: "What's the strangest thing you've ever eaten?", taken: false },
  { asks: "What was your nickname?", taken: false },
];

export function WhoShow({ frame }: { frame: WhoFrame }) {
  if (frame.part === 1 && frame.typed === undefined) {
    return (
      <div className="relative min-h-52 space-y-2">
        {QUESTIONS.map((q, i) => (
          <div
            key={q.asks}
            className={`flex min-h-14 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm leading-snug transition ${
              q.taken ? "border-edge/50 text-mute/70" : "border-edge bg-night-2 text-txt"
            } ${i === 1 && frame.press ? "scale-95 !border-gold" : ""}`}
          >
            <span className={q.taken ? "line-through" : ""}>{q.asks}</span>
            {q.taken ? <span className="text-xs">Taken</span> : null}
          </div>
        ))}
        <Finger left={70} top={42} press={frame.press} shown={frame.finger === true} />
      </div>
    );
  }

  if (frame.part === 1) {
    return (
      <div className="min-h-52">
        <p className="font-display text-xl leading-snug text-sand">{QUESTIONS[1].asks}</p>
        <p className="mt-3 min-h-14 rounded-xl border border-edge bg-night-2 p-3 text-lg text-txt">
          {frame.typed}
          <span className="text-gold">|</span>
        </p>
      </div>
    );
  }

  return (
    <div className="relative min-h-52">
      <div className="rounded-xl border border-edge bg-night-2 p-3">
        <p className="text-xs text-mute">{QUESTIONS[1].asks}</p>
        <p className="mt-1 font-display text-xl text-sand">&ldquo;Crocodile&rdquo;</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {["Mia", "Dek", "Rosa", "Tane"].map((name) => (
          <div
            key={name}
            className={`rounded-xl border py-3 text-center font-semibold transition ${
              name === "Dek" && frame.right
                ? "border-leaf bg-leaf text-night"
                : name === "Dek" && frame.press
                  ? "scale-95 border-gold bg-gold text-night"
                  : "border-gold/60 bg-night-2 text-sand"
            }`}
          >
            {name}
            {name === "Dek" && frame.right ? " ✓" : ""}
          </div>
        ))}
      </div>
      <Finger left={75} top={48} press={frame.press} shown={frame.finger === true} />
    </div>
  );
}
