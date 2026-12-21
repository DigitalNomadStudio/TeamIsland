import { uniquePoints } from "@/modules/challenge-engine";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface UniqueFrame extends Frame {
  /** Which answer the finger is over. */
  finger?: number;
  press?: boolean;
  /** Your answer has been tapped. */
  picked?: boolean;
  /** How many of the answers have had everybody else's names put on them. */
  shown?: number;
  points?: boolean;
  /** The wrong answer is pointed out. */
  wrong?: boolean;
}

/** Not one of the real questions, so watching it gives nothing away. */
const ANSWERS: { text: string; others: string[]; wrong?: boolean }[] = [
  { text: "Hat", others: ["Mia", "Jonno", "Priya", "Yusuf"] },
  { text: "Bathers", others: ["Tane", "Dek"] },
  { text: "Snow skis", others: ["Rosa"], wrong: true },
  { text: "Snorkel", others: [] },
];
const MINE = 3;

const PICK = "Pick the one you think nobody else will.";
const OTHERS = "Here's what everybody else picked.";

export const UNIQUE_FRAMES: UniqueFrame[] = [
  { ms: 2_400, say: "A question comes up, with a list of answers." },
  { ms: 1_000, say: PICK, finger: MINE },
  { ms: 1_600, say: PICK, finger: MINE, press: true, picked: true },
  { ms: 1_200, say: OTHERS, picked: true, shown: 1 },
  { ms: 1_200, say: OTHERS, picked: true, shown: 2 },
  { ms: 1_800, say: OTHERS, picked: true, shown: 3 },
  { ms: 2_800, say: "The more people who picked it, the less it scores.", picked: true, shown: 4, points: true },
  { ms: 2_800, say: "Snow skis is a wrong answer, so Rosa gets nothing.", picked: true, shown: 4, points: true, wrong: true },
  { ms: 0, say: `Nobody else picked yours. You get ${uniquePoints(0)} points!`, picked: true, shown: 4, points: true },
];

export function UniqueShow({ frame }: { frame: UniqueFrame }) {
  return (
    <div>
      <p className="text-center font-display text-lg text-sand">Something you take to the beach</p>
      <div className="relative mt-3">
        {ANSWERS.map((a, i) => {
          const mine = i === MINE && frame.picked;
          const names = [...(mine ? ["You"] : []), ...(i < (frame.shown ?? 0) ? a.others : [])];
          return (
            <div
              key={a.text}
              className={`mb-2 flex h-14 items-center justify-between gap-2 rounded-xl border px-3 transition ${
                mine
                  ? "border-gold bg-gold text-night"
                  : a.wrong && frame.wrong
                    ? "border-fire bg-fire/15 text-txt"
                    : "border-edge bg-night-2 text-txt"
              }`}
            >
              <span>
                <span className="block leading-tight font-semibold">{a.text}</span>
                <span className="block text-xs leading-tight">{names.join(", ") || "\u00a0"}</span>
              </span>
              {frame.points ? (
                <span className="shrink-0 font-semibold tabular-nums">
                  {a.wrong ? 0 : uniquePoints(i === MINE ? 0 : a.others.length - 1)}
                </span>
              ) : null}
            </div>
          );
        })}
        <Finger left={60} top={84} press={frame.press} shown={frame.finger !== undefined} />
      </div>
    </div>
  );
}
