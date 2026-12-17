import { CaptionPicture } from "../CaptionPicture";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface CaptionFrame extends Frame {
  part: 1 | 2;
  typed?: string;
  /** How many favourites have been tapped. */
  picked?: number;
  /** The caption the finger is over. */
  finger?: number;
  press?: boolean;
  /** The names go back on. */
  named?: boolean;
}

const WRITE = "Everybody gets the same picture. Write something funny under it.";
const VOTE = "Then you see everybody's, with no names. Tap your favourite three.";

/** Made up for this, so none of them turn up in the real one. */
const CAPTIONS = [
  { text: "Who ordered the well done?", by: "Dek" },
  { text: "My first day as a chef.", by: "Rosa" },
  { text: "It's a bit burnt.", by: "Mia" },
];

export const CAPTION_FRAMES: CaptionFrame[] = [
  { ms: 2_600, say: WRITE, part: 1, typed: "" },
  { ms: 500, say: WRITE, part: 1, typed: "Nobody" },
  { ms: 500, say: WRITE, part: 1, typed: "Nobody tell" },
  { ms: 2_200, say: WRITE, part: 1, typed: "Nobody tell my mum." },
  { ms: 2_600, say: VOTE, part: 2 },
  { ms: 700, say: VOTE, part: 2, finger: 1 },
  { ms: 500, say: VOTE, part: 2, finger: 1, press: true, picked: 1 },
  { ms: 700, say: VOTE, part: 2, finger: 0, picked: 1 },
  { ms: 500, say: VOTE, part: 2, finger: 0, press: true, picked: 2 },
  { ms: 700, say: VOTE, part: 2, finger: 2, picked: 2 },
  { ms: 500, say: VOTE, part: 2, finger: 2, press: true, picked: 3 },
  { ms: 2_600, say: "Your favourite gets three points, then two, then one.", part: 2, picked: 3 },
  { ms: 0, say: "Then you find out who wrote what. Most points wins.", part: 2, picked: 3, named: true },
];

/** The order they were tapped in: the second one first. */
const TAPPED = [1, 0, 2];

export function CaptionShow({ frame }: { frame: CaptionFrame }) {
  if (frame.part === 1) {
    return (
      <div className="min-h-64">
        <CaptionPicture scene="crab" />
        <p className="mt-3 min-h-12 rounded-xl border border-edge bg-night p-3 text-txt">
          {frame.typed}
          <span className="text-gold">|</span>
        </p>
      </div>
    );
  }
  return (
    <div className="relative min-h-64 space-y-2">
      {CAPTIONS.map((c, i) => {
        const place = TAPPED.indexOf(i);
        const on = place < (frame.picked ?? 0);
        return (
          <div
            key={c.text}
            className={`flex h-16 items-center gap-2 rounded-xl border px-3 text-sm transition ${
              on ? "border-gold bg-gold/15 text-sand" : "border-edge bg-night-2 text-txt"
            }`}
          >
            <span className="flex-1">
              {c.text}
              {frame.named ? <span className="block text-gold">{c.by}</span> : null}
            </span>
            {on ? (
              <span className="flex size-6 items-center justify-center rounded-full bg-gold font-semibold text-night">{place + 1}</span>
            ) : null}
          </div>
        );
      })}
      <Finger left={70} top={12 + (frame.finger ?? 1) * 27} press={frame.press} shown={frame.finger !== undefined} />
    </div>
  );
}
