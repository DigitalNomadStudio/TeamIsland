import { PhraseTiles, type Tile } from "../letters/PhraseTiles";
import { SIGN_STYLES, signPicture, type Sign } from "../letters/signs";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface LetterFrame extends Frame {
  /** Letters photographed so far, by spot. */
  found: number[];
  /** Before the phrase is cracked. */
  hidden?: boolean;
  /** The photo, and whether the square is round the letter yet. */
  photo?: "whole" | "boxed";
  finger?: boolean;
}

const WORD = "SHELL";
const SIGN: Sign = { street: "HILL LANE", style: SIGN_STYLES[0] };

export const LETTER_FRAMES: LetterFrame[] = [
  { ms: 2_600, say: "Crack the phrase. Clue: hold it to your ear.", found: [], hidden: true },
  { ms: 2_000, say: "Got it! Everybody finds one letter.", found: [] },
  { ms: 2_600, say: "Go to a street sign and take a photo.", found: [], photo: "whole", finger: true },
  { ms: 2_600, say: "Put the square around your letter.", found: [], photo: "boxed" },
  { ms: 2_000, say: "It drops into the phrase.", found: [1] },
  { ms: 2_000, say: "Your tribe finds the rest.", found: [0, 1, 3, 4] },
  { ms: 0, say: "Best mark out of 100 wins.", found: [0, 1, 2, 3, 4] },
];

export function LetterShow({ frame }: { frame: LetterFrame }) {
  const tiles = [...WORD].map((letter, i): Tile =>
    frame.hidden ? { kind: "blank" } : frame.found.includes(i) ? { kind: "sign", letter, style: SIGN_STYLES[i === 1 ? 0 : i % 4] } : { kind: "wanted", letter },
  );
  return (
    <div>
      <PhraseTiles text={WORD} tiles={tiles} />
      <div className="relative mt-3 aspect-[4/3] overflow-hidden rounded-xl bg-night">
        {frame.photo ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={signPicture(SIGN)} alt="" className="absolute top-[-26%] left-0 w-full" />
            {frame.photo === "boxed" ? <span className="absolute top-[37%] left-[15%] aspect-square w-[12%] border-4 border-gold" /> : null}
          </>
        ) : null}
        <Finger left={50} top={72} press={frame.photo === "whole"} shown={frame.finger === true} />
      </div>
    </div>
  );
}
