import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface CodeFrame extends Frame {
  /** The code letters worked out so far. */
  known: string;
  hint?: string;
  used: number;
  finger?: boolean;
  press?: boolean;
  done?: boolean;
}

const STUCK = "Stuck? Tap for a hint.";
const AGAIN = "Still stuck? Have another one.";
const ONE = "Every V is really a T.";
const TWO = "VJG is THE.";

export const CODE_FRAMES: CodeFrame[] = [
  { ms: 3_000, say: "You get a message you can't read.", known: "", used: 0 },
  { ms: 1_200, say: STUCK, known: "", used: 0, finger: true },
  { ms: 400, say: STUCK, known: "", used: 0, finger: true, press: true },
  { ms: 2_600, say: "A hint might swap a letter for you.", known: "V", used: 1, hint: ONE },
  { ms: 1_200, say: AGAIN, known: "V", used: 1, hint: ONE, finger: true },
  { ms: 400, say: AGAIN, known: "V", used: 1, hint: ONE, finger: true, press: true },
  { ms: 2_800, say: "Or it might give you a whole word.", known: "VJG", used: 2, hint: TWO },
  { ms: 3_000, say: "Got it? Type it in.", known: "VJGKFOCR", used: 2, done: true },
  { ms: 0, say: "Whoever uses the fewest hints wins.", known: "VJGKFOCR", used: 2, done: true },
];

/** "Hide the map", with every letter moved two along. */
const WORDS = [
  { coded: "JKFG", plain: "HIDE" },
  { coded: "VJG", plain: "THE" },
  { coded: "OCR", plain: "MAP" },
];

export function CodeShow({ frame }: { frame: CodeFrame }) {
  return (
    <div className="relative min-h-52">
      <div className="flex justify-center gap-4 rounded-xl border border-gold/50 bg-night-2 px-2 py-3 font-mono">
        {WORDS.map((w) => (
          <span key={w.coded} className="flex">
            {[...w.coded].map((letter, i) => {
              const known = frame.known.includes(letter);
              return (
                <span key={i} className="flex w-5 flex-col items-center leading-tight">
                  <span className={`text-xl font-bold ${known ? "text-leaf" : "text-edge"}`}>{known ? w.plain[i] : "_"}</span>
                  <span className={known ? "text-mute/60" : "text-sand"}>{letter}</span>
                </span>
              );
            })}
          </span>
        ))}
      </div>
      {frame.done ? (
        <p className="mt-4 rounded-xl border border-edge bg-night p-3 text-lg text-txt">
          hide the map<span className="text-gold">|</span>
        </p>
      ) : (
        <>
          <p className="mt-4 h-6 text-center text-sand">{frame.hint}</p>
          <p
            className={`mt-3 rounded-full border border-gold py-2.5 text-center font-semibold transition ${
              frame.press ? "scale-95 bg-gold text-night" : "text-gold"
            }`}
          >
            {frame.used === 0 ? "Give me a hint" : "Another hint"}
          </p>
        </>
      )}
      <p className="mt-2 text-center text-sm text-mute">
        {frame.used} {frame.used === 1 ? "hint" : "hints"} used
      </p>
      <Finger left={70} top={70} press={frame.press} shown={frame.finger === true} />
    </div>
  );
}
