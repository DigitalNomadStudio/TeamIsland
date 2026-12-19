"use client";

import { useEffect, useRef, useState } from "react";
import { CAPTION_FRAMES, CaptionShow } from "./CaptionShow";
import { CODE_FRAMES, CodeShow } from "./CodeShow";
import { CRAB_FRAMES, CrabShow } from "./CrabShow";
import { FIRE_FRAMES, FireShow } from "./FireShow";
import { FAR_FRAMES, FarShow } from "./FarShow";
import { HUNT_FRAMES, HuntShow } from "./HuntShow";
import { LIGHTS_FRAMES, LightsShow } from "./LightsShow";
import { MARK_FRAMES, MarkShow } from "./MarkShow";
import { STEADY_FRAMES, SteadyShow } from "./SteadyShow";
import { TARGET_FRAMES, TargetShow } from "./TargetShow";
import { WHO_FRAMES, WhoShow } from "./WhoShow";

/** One moment of a "Show me": how long it stays up, and what the host would say over it. */
export interface Frame {
  ms: number;
  say: string;
}

/**
 * The challenges that can show themselves, by id. Each is a list of moments and
 * something that draws the one we are up to, so adding another is two things and a line.
 */
const SHOWS: Record<string, { frames: Frame[]; draw: (at: number) => React.ReactNode; /** The first moment is up before anybody taps, in place of words. */ open?: boolean }> = {
  A01: { frames: LIGHTS_FRAMES, draw: (at) => <LightsShow frame={LIGHTS_FRAMES[at]} /> },
  A09: { frames: WHO_FRAMES, draw: (at) => <WhoShow frame={WHO_FRAMES[at]} /> },
  A37: { frames: HUNT_FRAMES, draw: (at) => <HuntShow frame={HUNT_FRAMES[at]} /> },
  A59: { frames: TARGET_FRAMES, draw: (at) => <TargetShow frame={TARGET_FRAMES[at]} /> },
  A63: { frames: MARK_FRAMES, draw: (at) => <MarkShow frame={MARK_FRAMES[at]} /> },
  A42: { frames: CRAB_FRAMES, draw: (at) => <CrabShow frame={CRAB_FRAMES[at]} /> },
  A71: { frames: CAPTION_FRAMES, draw: (at) => <CaptionShow frame={CAPTION_FRAMES[at]} /> },
  A84: { frames: CODE_FRAMES, draw: (at) => <CodeShow frame={CODE_FRAMES[at]} /> },
  A86: { frames: STEADY_FRAMES, draw: (at) => <SteadyShow frame={STEADY_FRAMES[at]} /> },
  A103: { frames: FIRE_FRAMES, draw: (at) => <FireShow frame={FIRE_FRAMES[at]} /> },
  A104: { frames: FAR_FRAMES, draw: (at) => <FarShow frame={FAR_FRAMES[at]} />, open: true },
};

/**
 * The first round, played by itself, for everybody who would rather watch than read.
 * Which is everybody. Les's call, 17 December 2026. It is always the same round and
 * never the real one, so watching it gives nothing away.
 */
export function ShowMe({ id }: { id: string }) {
  const [at, setAt] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const show = SHOWS[id];

  function stop() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  // Cleanup only. Nothing sets state in the effect body.
  useEffect(() => stop, []);

  if (!show) return null;

  function play() {
    stop();
    // Up to the top, so all of it is on the screen and not just the first half.
    box.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    let wait = 0;
    show.frames.forEach((f, i) => {
      timers.current.push(setTimeout(() => setAt(i), wait));
      wait += f.ms;
    });
  }

  const over = at === show.frames.length - 1;
  const shown = at ?? (show.open ? 0 : null);

  return (
    <div ref={box} className="mt-5 scroll-mt-4">
      {shown === null ? null : (
        <div className="mb-3 rounded-2xl border border-gold/50 bg-gold/10 p-4">
          <p role="status" className="flex min-h-14 items-center justify-center text-center text-lg leading-snug font-semibold text-sand">
            {show.frames[shown].say}
          </p>
          <div aria-hidden className="pointer-events-none mx-auto mt-3 max-w-72 select-none">
            {show.draw(shown)}
          </div>
        </div>
      )}
      {at === null || over ? (
        <button
          type="button"
          onClick={play}
          className="press flex w-full items-center justify-center gap-2 rounded-full border-2 border-gold py-3 text-lg font-semibold text-gold"
        >
          <span aria-hidden>▶</span> {over ? "Show me again" : "Show me"}
        </button>
      ) : null}
    </div>
  );
}
