import type { Picture } from "@/modules/challenge-engine";
import { PatternChoices, PatternGap, PatternPicture } from "../PatternPicture";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface PatternFrame extends Frame {
  /** Which picture in the row is being pointed out. */
  look?: number;
  finger?: boolean;
  press?: boolean;
  /** The answer has been tapped, and is in the gap. */
  picked?: boolean;
}

/** A starfish going up a step at a time. Not one of the real ones, so watching it gives nothing away. */
const step = (y: number): Picture => ({ things: [{ thing: "starfish", x: 50, y, size: 40 }] });
const ROW = [step(76), step(50)];
const CHOICES = [step(76), step(24), step(50)];
const RIGHT = 1;

export const PATTERN_FRAMES: PatternFrame[] = [
  { ms: 2_200, say: "The top row is the puzzle. Look for its rule." },
  { ms: 1_600, say: "The starfish starts at the bottom.", look: 0 },
  { ms: 1_600, say: "Then it goes up a step.", look: 1 },
  { ms: 1_800, say: "So what comes next?", look: 2 },
  { ms: 1_200, say: "Tap the one that fits.", finger: true },
  { ms: 1_400, say: "Tap the one that fits.", finger: true, press: true, picked: true },
  { ms: 2_600, say: "It drops into the gap, so you can see if it looks right.", picked: true, look: 2 },
  { ms: 0, say: "Not sure? Have a guess. A wrong answer costs nothing.", picked: true },
];

export function PatternShow({ frame }: { frame: PatternFrame }) {
  const ring = (i: number) => `rounded-lg transition ${frame.look === i ? "ring-4 ring-gold" : ""}`;
  return (
    <div className="relative">
      <div className="grid grid-cols-3 gap-3">
        {ROW.map((p, i) => (
          <div key={i} className={ring(i)}>
            <PatternPicture picture={p} />
          </div>
        ))}
        <div className={ring(2)}>{frame.picked ? <PatternPicture picture={CHOICES[RIGHT]} /> : <PatternGap />}</div>
      </div>
      <PatternChoices says="Tap the picture that fits">
        <div className="grid grid-cols-3 gap-3">
          {CHOICES.map((p, i) => (
            <div key={i} className={`rounded-xl border-4 ${i === RIGHT && frame.picked ? "border-gold" : "border-transparent"}`}>
              <PatternPicture picture={p} />
            </div>
          ))}
        </div>
      </PatternChoices>
      <Finger left={50} top={84} press={frame.press} shown={frame.finger === true} />
    </div>
  );
}
