"use client";

import { useEffect, useRef, useState } from "react";
import { BRIDGE_FRAMES, BridgeShow } from "./BridgeShow";
import { CAPTION_FRAMES, CaptionShow } from "./CaptionShow";
import { CODE_FRAMES, CodeShow } from "./CodeShow";
import { CRAB_FRAMES, CrabShow } from "./CrabShow";
import { EEL_FRAMES, EelShow } from "./EelShow";
import { HIDDEN_FRAMES, HiddenShow } from "./HiddenShow";
import { FIRE_FRAMES, FireShow } from "./FireShow";
import { FAR_FRAMES, FarShow } from "./FarShow";
import { HUNT_FRAMES, HuntShow } from "./HuntShow";
import { LETTER_FRAMES, LetterShow } from "./LetterShow";
import { LIGHTS_FRAMES, LightsShow } from "./LightsShow";
import { MARK_FRAMES, MarkShow } from "./MarkShow";
import { PATTERN_FRAMES, PatternShow } from "./PatternShow";
import { ROPE_FRAMES, RopeShow } from "./RopeShow";
import { SHELL_FRAMES, ShellShow } from "./ShellShow";
import { STEADY_FRAMES, SteadyShow } from "./SteadyShow";
import { TARGET_FRAMES, TargetShow } from "./TargetShow";
import { TREASURE_FRAMES, TreasureShow } from "./TreasureShow";
import { UNIQUE_FRAMES, UniqueShow } from "./UniqueShow";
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
interface Show {
  frames: Frame[];
  draw: (at: number) => React.ReactNode;
  /** Goes round by itself with nothing to tap, because it is all the explaining there is. */
  open?: boolean;
}

const SHOWS: Record<string, Show> = {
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
  A105: { frames: ROPE_FRAMES, draw: (at) => <RopeShow frame={ROPE_FRAMES[at]} /> },
  A106: { frames: BRIDGE_FRAMES, draw: (at) => <BridgeShow frame={BRIDGE_FRAMES[at]} /> },
  A107: { frames: TREASURE_FRAMES, draw: (at) => <TreasureShow frame={TREASURE_FRAMES[at]} /> },
  A108: { frames: SHELL_FRAMES, draw: (at) => <ShellShow frame={SHELL_FRAMES[at]} /> },
  A109: { frames: UNIQUE_FRAMES, draw: (at) => <UniqueShow frame={UNIQUE_FRAMES[at]} /> },
  A110: { frames: PATTERN_FRAMES, draw: (at) => <PatternShow frame={PATTERN_FRAMES[at]} /> },
  A112: { frames: EEL_FRAMES, draw: (at) => <EelShow frame={EEL_FRAMES[at]} /> },
  A113: { frames: HIDDEN_FRAMES, draw: (at) => <HiddenShow frame={HIDDEN_FRAMES[at]} /> },
  A111: { frames: LETTER_FRAMES, draw: (at) => <LetterShow frame={LETTER_FRAMES[at]} /> },
  A104: { frames: FAR_FRAMES, draw: (at) => <FarShow frame={FAR_FRAMES[at]} />, open: true },
};

/** How long the last moment stays up before it goes round again. */
const REST_MS = 3_500;

function Picture({ show, at, live = false }: { show: Show; at: number; live?: boolean }) {
  return (
    <div className="rounded-2xl border border-gold/50 bg-gold/10 p-4">
      <p role={live ? "status" : undefined} className="flex min-h-14 items-center justify-center text-center text-lg leading-snug font-semibold text-sand">
        {show.frames[at].say}
      </p>
      <div aria-hidden className="pointer-events-none mx-auto mt-3 max-w-72 select-none">
        {show.draw(at)}
      </div>
    </div>
  );
}

function RoundAndRound({ show }: { show: Show }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setAt((at + 1) % show.frames.length), show.frames[at].ms || REST_MS);
    return () => clearTimeout(timer);
  }, [at, show]);
  return (
    <div className="mt-5">
      <Picture show={show} at={at} />
    </div>
  );
}

/** Whether there is anything to watch, for the opening screen. */
export const hasHint = (id: string): boolean => SHOWS[id] !== undefined;

export function ShowMe({ id }: { id: string }) {
  const show = SHOWS[id];
  if (!show) return null;
  return show.open ? <RoundAndRound show={show} /> : <OnATap show={show} />;
}

/**
 * The first round, played by itself, for everybody who would rather watch than read.
 * Which is everybody. Les's call, 17 December 2026. It is always the same round and
 * never the real one, so watching it gives nothing away.
 */
function OnATap({ show }: { show: Show }) {
  const [at, setAt] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const box = useRef<HTMLDivElement>(null);

  function stop() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  // Cleanup only. Nothing sets state in the effect body.
  useEffect(() => stop, []);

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

  return (
    <div ref={box} className="mt-5 scroll-mt-4">
      {at === null ? null : (
        <div className="mb-3">
          <Picture show={show} at={at} live />
        </div>
      )}
      {at === null || over ? (
        <button
          type="button"
          onClick={play}
          className="press flex w-full items-center justify-center gap-2 rounded-full border-2 border-gold py-3 text-lg font-semibold text-gold"
        >
          <span aria-hidden>▶</span> {over ? "Hint again" : "Hint"}
        </button>
      ) : null}
    </div>
  );
}
