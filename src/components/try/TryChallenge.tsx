"use client";

import { useState } from "react";
import { LEVELS, LEVEL_NAMES, levelFor, type Challenge, type Level } from "@/modules/challenge-engine";
import { ChallengePlay } from "@/components/challenge/ChallengePlay";
import { FarRealTest } from "@/components/challenge/far/FarRealTest";
import { HOW_TO, type HowTo } from "./howto";
import { TEN } from "./ten";

/**
 * One challenge being tried out, as many times as you like. It opens the way a player
 * sees it, with fuller instructions behind "How to play" and a way to start again.
 */
export function TryChallenge({ challenge }: { challenge: Challenge }) {
  const [playing, setPlaying] = useState(false);
  /** Each go is a fresh one: new lights, a new number, perhaps a new twist. */
  const [go, setGo] = useState(0);
  /** Kept from one go to the next. Undefined for a challenge with no levels. */
  const [level, setLevel] = useState(() => levelFor(challenge));
  const how = HOW_TO[challenge.id];
  const decidedBy = TEN.find((t) => t.id === challenge.id)?.decidedBy;

  /** Back to the opening screen, with a fresh game behind it. */
  function again() {
    setGo((g) => g + 1);
    setPlaying(false);
    window.scrollTo(0, 0);
  }

  // Nothing to practise: it is one button, and the real thing is the only way to see it.
  if (challenge.format === "far-photo") {
    return (
      <div className="mx-auto w-full max-w-md px-4 pt-6 pb-10">
        <h1 className="mb-5 text-4xl text-sand">{challenge.name}</h1>
        <FarRealTest />
      </div>
    );
  }

  return (
    <>
      {playing ? (
        <div className="sticky top-0 z-10 border-b border-edge bg-night">
          <div className="mx-auto w-full max-w-md px-4 py-2">
            <button type="button" onClick={again} className="min-h-11 w-full rounded-full border border-gold text-sm text-gold">
              {level ? `Start again, or change from ${LEVEL_NAMES[level].toLowerCase()}` : "Start again"}
            </button>
          </div>
        </div>
      ) : level ? (
        <LevelPicker levels={LEVELS.filter((l) => challenge.levels?.includes(l))} picked={level} onPick={setLevel} />
      ) : null}
      <ChallengePlay
        key={go}
        challenge={challenge}
        go={go}
        level={level}
        howTo={how ? <HowToWords how={how} minutes={challenge.minutes.typical} decidedBy={decidedBy} /> : undefined}
        onBegin={() => setPlaying(true)}
      />
    </>
  );
}

/**
 * How hard to make it. Here for trying things out: in a season it is set before anybody plays.
 *
 * Plain buttons, not radios. A radio tapped before the page has finished starting up lights
 * up by itself while the game stays on medium, so somebody plays medium thinking it's hard.
 */
function LevelPicker({ levels, picked, onPick }: { levels: Level[]; picked: Level; onPick: (level: Level) => void }) {
  return (
    <fieldset className="mx-auto w-full max-w-md px-4">
      <legend className="pt-6 pb-3 text-lg font-semibold text-sand">How hard do you want it?</legend>
      <div className="flex gap-2">
        {levels.map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={l === picked}
            onClick={() => onPick(l)}
            className="press min-h-11 flex-1 rounded-full border border-edge text-sm text-txt aria-pressed:border-gold aria-pressed:bg-gold aria-pressed:font-semibold aria-pressed:text-night"
          >
            {LEVEL_NAMES[l]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** What it is, what to do, how you win, and anything worth knowing. */
function HowToWords({ how, minutes, decidedBy }: { how: HowTo; minutes: number; decidedBy?: string }) {
  return (
    <>
      <p className="text-lg leading-snug text-txt">{how.idea}</p>
      <p className="mt-1 text-sm text-mute">{how.time ?? `Allow about ${minutes} min`}</p>
      <h2 className="mt-6 text-xl text-gold">What to do</h2>
      <ol className="mt-2 list-decimal space-y-2 pl-5 text-txt">
        {how.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <h2 className="mt-6 text-xl text-gold">How you win</h2>
      <p className="mt-2 text-txt">{how.win}</p>
      <p className="mt-1 text-sm text-mute">{decidedBy}</p>
      {how.worthKnowing ? (
        <>
          <h2 className="mt-6 text-xl text-gold">Worth knowing</h2>
          <p className="mt-2 text-txt">{how.worthKnowing}</p>
        </>
      ) : null}
    </>
  );
}
