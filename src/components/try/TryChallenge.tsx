"use client";

import { useState } from "react";
import type { Challenge } from "@/modules/challenge-engine";
import { ChallengePlay, opensOnOneScreen } from "@/components/challenge/ChallengePlay";
import { ShowMe } from "@/components/challenge/show/ShowMe";
import { FarRealTest } from "@/components/challenge/far/FarRealTest";
import { HOW_TO, type HowTo } from "./howto";
import { TEN } from "./ten";

/**
 * One challenge being tried out, as many times as you like. How to play first, then the
 * challenge as a player sees it, with a way back to either at any point.
 */
export function TryChallenge({ challenge }: { challenge: Challenge }) {
  const [playing, setPlaying] = useState(false);
  /** Each go is a fresh one: new lights, a new number, perhaps a new twist. */
  const [go, setGo] = useState(0);
  const how = HOW_TO[challenge.id];
  const decidedBy = TEN.find((t) => t.id === challenge.id)?.decidedBy;

  function play() {
    setGo((g) => g + 1);
    setPlaying(true);
    window.scrollTo(0, 0);
  }

  /** Back to the opening screen, with a fresh game behind it. */
  function again() {
    setGo((g) => g + 1);
    explain();
  }

  function explain() {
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

  // One opening screen, with all the writing tucked behind "How to play".
  if (opensOnOneScreen(challenge)) {
    return (
      <>
        {playing ? (
          <div className="sticky top-0 z-10 border-b border-edge bg-night">
            <div className="mx-auto w-full max-w-md px-4 py-2">
              <button type="button" onClick={again} className="min-h-11 w-full rounded-full border border-gold text-sm text-gold">
                Start again
              </button>
            </div>
          </div>
        ) : null}
        <ChallengePlay
          key={go}
          challenge={challenge}
          go={go}
          howTo={how ? <HowToWords how={how} decidedBy={decidedBy} /> : undefined}
          onBegin={() => setPlaying(true)}
        />
      </>
    );
  }

  if (playing) {
    return (
      <>
        <div className="sticky top-0 z-10 border-b border-edge bg-night">
          <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-2 px-4 py-2">
            <button type="button" onClick={explain} className="min-h-11 rounded-full border border-edge text-sm text-txt">
              How to play
            </button>
            <button type="button" onClick={play} className="min-h-11 rounded-full border border-gold text-sm text-gold">
              Start again
            </button>
          </div>
        </div>
        <ChallengePlay key={go} challenge={challenge} go={go} />
      </>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 pt-6 pb-10">
      <h1 className="text-4xl text-sand">{challenge.name}</h1>
      <p className="mt-2 text-sm text-mute">{how?.time ?? `Allow about ${challenge.minutes.typical} min`}</p>
      {how ? (
        <>
          <p className="mt-4 text-lg leading-snug text-txt">{how.idea}</p>
          <ShowMe id={challenge.id} />
          <HowToWords how={how} decidedBy={decidedBy} />
        </>
      ) : (
        <p className="mt-4 text-lg leading-snug text-txt">{challenge.copy.brief}</p>
      )}
      <button
        type="button"
        onClick={play}
        className="mt-8 w-full rounded-full bg-fire py-4 font-semibold text-night"
      >
        {go === 0 ? "Try it" : "Try it again"}
      </button>
      <p className="mt-3 text-center text-sm text-mute">
        You can play it as many times as you like. Every game is different.
      </p>
    </div>
  );
}

/** What to do, how you win, and anything worth knowing. */
function HowToWords({ how, decidedBy }: { how: HowTo; decidedBy?: string }) {
  return (
    <>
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
