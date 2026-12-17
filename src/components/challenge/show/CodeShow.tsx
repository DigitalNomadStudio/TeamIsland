import type { Frame } from "./ShowMe";

interface CodeFrame extends Frame {
  /** How many of the letters have been turned back. */
  solved: number;
  /** The word being looked at. */
  look?: boolean;
  hint?: string;
  done?: boolean;
}

const PLAIN = "HIDE THE MAP";
/** Every letter moved two along. */
const CODED = "JKFG VJG OCR";
const SHORT = "Start with a short word. VJG could be THE.";
const SHIFT = "V is T moved two along. So every letter has moved two.";
const BACK = "Move them all back two, and you can read it.";

export const CODE_FRAMES: CodeFrame[] = [
  { ms: 3_000, say: "You get a message you can't read.", solved: 0 },
  { ms: 3_200, say: SHORT, solved: 0, look: true },
  { ms: 3_600, say: SHIFT, solved: 0, look: true, hint: "T → U → V" },
  ...Array.from({ length: PLAIN.length }, (_, i): CodeFrame => ({ ms: 220, say: BACK, solved: i + 1, hint: "Back two" })),
  { ms: 2_600, say: "Type it in. The quickest to get it right wins.", solved: PLAIN.length, done: true },
  { ms: 0, say: "Careful. A wrong guess adds a minute.", solved: PLAIN.length, done: true },
];

export function CodeShow({ frame }: { frame: CodeFrame }) {
  return (
    <div className="min-h-40">
      <p className="flex justify-center gap-3 rounded-xl border border-gold/50 bg-night-2 px-2 py-5 font-mono text-2xl font-semibold">
        {CODED.split(" ").map((word, w) => {
          const from = CODED.split(" ").slice(0, w).join(" ").length + (w > 0 ? 1 : 0);
          return (
            <span key={word} className={`rounded px-1 transition ${frame.look && w === 1 ? "bg-gold/25" : ""}`}>
              {word.split("").map((letter, i) => {
                const at = from + i;
                const turned = at < frame.solved;
                return (
                  <span key={at} className={turned ? "text-leaf" : "text-sand"}>
                    {turned ? PLAIN[at] : letter}
                  </span>
                );
              })}
            </span>
          );
        })}
      </p>
      <p className="mt-3 h-8 text-center font-display text-2xl text-gold">{frame.hint}</p>
      {frame.done ? <p className="text-center font-display text-2xl text-leaf">Cracked it</p> : null}
    </div>
  );
}
