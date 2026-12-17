import { HuntPicture } from "../HuntPicture";
import { Finger } from "./Finger";
import type { Frame } from "./ShowMe";

interface HuntFrame extends Frame {
  /** The colour has been shown, so the clock is running. */
  colour?: boolean;
  clock?: string;
  /** The mug is in front of the camera. */
  found?: boolean;
  finger?: boolean;
  press?: boolean;
  /** Taken, with the stamp on it. */
  stamped?: boolean;
}

/** White is never dealt, so the example can't hand anybody the answer. */
const WHITE = { name: "white", swatch: "#f8f5ee" };
const SHOOT = "Take its photo in here, with our camera.";

export const HUNT_FRAMES: HuntFrame[] = [
  { ms: 2_600, say: "You get a question." },
  { ms: 3_000, say: "Then you get a colour, and your ten minutes start.", colour: true, clock: "10:00" },
  { ms: 3_200, say: "Find something that answers the question, in that colour.", colour: true, clock: "9:59" },
  { ms: 2_400, say: "A white mug! You can drink from it, and it's white.", colour: true, clock: "7:12", found: true },
  { ms: 1_200, say: SHOOT, colour: true, clock: "7:08", found: true, finger: true },
  { ms: 700, say: SHOOT, colour: true, clock: "7:07", found: true, finger: true, press: true },
  { ms: 3_000, say: "Your name and the time go on it by themselves.", colour: true, found: true, stamped: true },
  { ms: 0, say: "A photo that's already on your phone can't be used.", colour: true, found: true, stamped: true },
];

export function HuntShow({ frame }: { frame: HuntFrame }) {
  return (
    <>
      <div className="rounded-xl border border-gold/40 bg-gold/10 p-3">
        <p className="text-[0.65rem] tracking-[0.16em] text-gold uppercase">The question</p>
        <p className="font-semibold text-txt">What can you drink from?</p>
      </div>
      <div
        className={`mt-2 flex items-center gap-3 rounded-xl border border-edge bg-night-2 p-2 transition-opacity duration-500 ${
          frame.colour ? "" : "opacity-0"
        }`}
      >
        <span className="size-9 rounded-lg border border-edge" style={{ backgroundColor: WHITE.swatch }} />
        <span className="font-display text-xl text-sand">White</span>
        <span className="ml-auto font-display text-xl text-gold tabular-nums">{frame.clock}</span>
      </div>
      <div className="relative mx-auto mt-2 w-36 overflow-hidden rounded-xl border border-edge bg-night-2">
        <div className={`transition-opacity duration-500 ${frame.found ? "" : "opacity-0"}`}>
          <HuntPicture thing="mug" colour={WHITE} name="An example" />
        </div>
        <div
          className={`absolute inset-x-0 bottom-0 bg-night/85 px-2 py-1 text-[0.65rem] leading-tight text-txt transition-opacity ${
            frame.stamped ? "" : "opacity-0"
          }`}
        >
          <span className="block text-gold">TEAMISLAND · WHITE</span>
          You · 4:12 pm
        </div>
      </div>
      <div className="relative mt-2 pb-6">
        <div
          className={`rounded-full bg-fire py-3 text-center font-semibold text-night transition ${frame.press ? "scale-95" : ""} ${
            frame.found && !frame.stamped ? "" : "opacity-30"
          }`}
        >
          Take it
        </div>
        <Finger left={70} top={35} press={frame.press} shown={frame.finger === true} />
      </div>
    </>
  );
}
