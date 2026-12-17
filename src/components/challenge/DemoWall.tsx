"use client";

import { useState } from "react";
import {
  HUNT_COLOURS,
  canAppeal,
  castWallVote,
  wallCall,
  wallOutcome,
  type BunkerVerdict,
  type HuntColour,
  type WallVote,
} from "@/modules/challenge-engine";
import { HuntPicture, type Thing } from "./HuntPicture";

const ME = "you";

/** Two things that fit each clue, and one that plainly doesn't. */
const THINGS: Record<string, { fits: [Thing, Thing]; wrong: Thing }> = {
  "A37-t1": { fits: ["shirt", "hat"], wrong: "mug" },
  "A37-t2": { fits: ["apple", "sweet"], wrong: "hat" },
  "A37-t3": { fits: ["mug", "bottle"], wrong: "book" },
  "A37-t4": { fits: ["book", "sign"], wrong: "ball" },
  "A37-t5": { fits: ["pen", "ball"], wrong: "shirt" },
};

const group = (right: number, notRight: number): WallVote[] =>
  Array.from({ length: right + notRight }, (_, i) => ({ voterId: `pretend-${i}`, right: i < right }));

/** What the rest of the group says. Your own gets turned down, so there is something to appeal. */
const SAID = { good: group(4, 1), bad: group(1, 3), yours: group(1, 3) };

export interface WallResult {
  mine: BunkerVerdict;
  /** Names of the pretend players whose photos were turned down. */
  struck: string[];
}

/**
 * The photo wall with pretend players: judge theirs, see what the group decided, and if
 * yours was turned down, accept it or take it to the bunker. The rules are the challenge
 * engine's, and only the other people are made up.
 */
export function DemoWall({
  photo,
  colour,
  twist,
  twistId,
  names,
  onDone,
}: {
  photo: string;
  colour: HuntColour;
  twist?: string;
  twistId?: string;
  /** Four of the pretend players. */
  names: string[];
  onDone: (result: WallResult) => void;
}) {
  const [mine, setMine] = useState<Record<string, boolean>>({});
  const [decided, setDecided] = useState(false);
  const [bunker, setBunker] = useState<BunkerVerdict | "accepted" | null>(null);

  const things = THINGS[twistId ?? ""] ?? THINGS["A37-t3"];
  const otherColour = HUNT_COLOURS.find((c) => c.name !== colour.name && c.name !== "orange") as HuntColour;
  const theirs = [
    { name: names[0], thing: things.fits[0], colour, good: true },
    { name: names[1], thing: things.fits[0], colour: otherColour, good: false },
    { name: names[2], thing: things.fits[1], colour, good: true },
    { name: names[3], thing: things.wrong, colour, good: false },
  ].map((p) => {
    const said = p.good ? SAID.good : SAID.bad;
    const votes = p.name in mine ? castWallVote(said, { voterId: ME, right: mine[p.name] }, p.name) : said;
    return { ...p, call: wallCall(votes) };
  });
  const yours = wallCall(SAID.yours);
  const left = theirs.filter((p) => !(p.name in mine)).length;

  function finish(ruling?: BunkerVerdict) {
    onDone({
      mine: wallOutcome(SAID.yours, ruling),
      struck: theirs.filter((p) => p.call.verdict === "struck").map((p) => p.name),
    });
  }

  const asked = (
    <div className="flex items-center gap-4 rounded-2xl border border-edge bg-night-2 p-4">
      <span aria-hidden className="h-12 w-12 shrink-0 rounded-xl border border-edge" style={{ backgroundColor: colour.swatch }} />
      <div>
        <p className="font-display text-2xl text-sand capitalize">{colour.name}</p>
        <p className="text-sm text-txt">{twist}</p>
      </div>
    </div>
  );

  if (!decided) {
    return (
      <div>
        <h2 className="text-2xl text-gold">The photo wall</h2>
        <p className="mt-1 mb-4 text-txt">
          The challenge has closed and everybody&apos;s photos are up. You are the judge. Does each one answer the question, in the right colour?
        </p>
        {asked}
        <ul className="mt-4 grid grid-cols-2 gap-3">
          {theirs.map((p) => (
            <li key={p.name} className="rounded-2xl border border-edge bg-night-2 p-2">
              <HuntPicture thing={p.thing} colour={p.colour} name={p.name} />
              <p className="mt-2 px-1 font-semibold text-sand">{p.name}</p>
              <div className="mt-2 grid gap-2">
                {[true, false].map((right) => (
                  <button
                    key={String(right)}
                    type="button"
                    aria-pressed={mine[p.name] === right}
                    onClick={() => setMine((was) => ({ ...was, [p.name]: right }))}
                    className={`min-h-11 rounded-full border text-sm ${
                      mine[p.name] === right
                        ? right
                          ? "border-leaf bg-leaf font-semibold text-night"
                          : "border-fire bg-fire font-semibold text-night"
                        : "border-edge text-txt"
                    }`}
                  >
                    {right ? "Looks right" : "Not right"}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-3 rounded-2xl border border-gold/40 bg-night-2 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="Your photo, with the stamp on it" className="max-h-72 w-full rounded-xl object-contain" />
          <p className="mt-2 text-sm text-mute">Yours. Everybody else is judging this one.</p>
        </div>
        <button
          type="button"
          disabled={left > 0}
          onClick={() => {
            setDecided(true);
            window.scrollTo(0, 0);
          }}
          className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-50"
        >
          {left > 0 ? `${left} still to judge` : "See what the group decided"}
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-2xl text-gold">What the group decided</h2>
      <p className="mt-1 text-sm text-mute">
        A photo is turned down when at least two people say it isn&apos;t right, and they outnumber the ones who say it is.
      </p>
      <ul className="mt-4 space-y-2">
        {theirs.map((p) => (
          <li key={p.name} className="flex items-center gap-3 rounded-2xl border border-edge bg-night-2 p-2">
            <div className="w-16 shrink-0">
              <HuntPicture thing={p.thing} colour={p.colour} name={p.name} />
            </div>
            <div>
              <p className="font-semibold text-sand">{p.name}</p>
              <p className="text-sm text-mute">
                {p.call.right} right, {p.call.notRight} not right
              </p>
            </div>
            <p className={`ml-auto pr-2 text-sm font-semibold ${p.call.verdict === "stands" ? "text-leaf" : "text-fire"}`}>
              {p.call.verdict === "stands" ? "Counts" : "Turned down"}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-5 rounded-2xl border border-fire/50 bg-fire/10 p-4">
        <div className="flex gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="Your photo" className="h-24 w-20 shrink-0 rounded-xl object-cover" />
          <div>
            <p className="font-display text-xl text-sand">Yours was turned down</p>
            <p className="mt-1 text-sm text-txt">
              {yours.right} right, {yours.notRight} not right.
            </p>
          </div>
        </div>
        <p className="mt-3 text-sm text-mute">
          The pretend players always turn yours down, so you can see what happens next. They haven&apos;t really looked at it.
        </p>
        {bunker === null && canAppeal(SAID.yours, ME, ME) ? (
          <div className="mt-4 grid gap-2">
            <button
              type="button"
              onClick={() => setBunker("stands")}
              className="rounded-full bg-fire py-3 font-semibold text-night"
            >
              It is right. Send it to the bunker
            </button>
            <button type="button" onClick={() => setBunker("accepted")} className="rounded-full border border-edge py-3 text-txt">
              Fair enough
            </button>
          </div>
        ) : null}
      </div>

      {bunker !== null ? (
        <div role="status" className="mt-5 rounded-2xl border border-gold/50 bg-gold/10 p-5">
          <p className="font-display text-xl text-sand">
            {bunker === "accepted" ? "It doesn't count" : "The bunker says it counts"}
          </p>
          <p className="mt-2 text-txt">
            {bunker === "accepted"
              ? "You took the group's word for it."
              : "The voted-out players looked at your photo and ruled 4 to 1 your way. Their word is final."}
          </p>
          <button
            type="button"
            onClick={() => finish(bunker === "accepted" ? undefined : bunker)}
            className="mt-4 w-full rounded-full bg-fire py-3 font-semibold text-night"
          >
            See where that put you
          </button>
        </div>
      ) : null}
    </div>
  );
}
