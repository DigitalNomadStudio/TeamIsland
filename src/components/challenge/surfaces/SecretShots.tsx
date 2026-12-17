"use client";

import { useState } from "react";
import { PLATES, SHOTS, mostAtOne, platesLeft, seededOrder } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

const ME = "you";

/**
 * Secret Allocation. Choosing is quiet and the reveal is the show, so the reveal goes
 * one player at a time, at the speed of whoever is tapping. Yours is read out last.
 */
export function SecretShots({
  seed,
  twistId,
  names,
  onDone,
}: {
  seed: string;
  twistId?: string;
  names: string[];
  onDone: (result: SurfaceResult) => void;
}) {
  const [mine, setMine] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const [shown, setShown] = useState(0);

  const everyone = [ME, ...names];
  const most = mostAtOne(twistId);
  const at = (name: string) => mine.filter((n) => n === name).length;

  if (!locked) {
    const left = SHOTS - mine.length;
    return (
      <div>
        <p aria-live="polite" className="text-center text-lg text-sand">
          {left === 0 ? "All three spent" : `${left} ${left === 1 ? "shot" : "shots"} left`}
        </p>
        <ul className="mt-4 space-y-2">
          {names.map((name) => (
            <li key={name} className="flex items-center gap-3 rounded-2xl border border-edge bg-night-2 p-3">
              <span className="flex-1 font-semibold text-sand">{name}</span>
              <Plates left={PLATES - at(name)} />
              <button
                type="button"
                aria-label={`Take a shot back from ${name}`}
                disabled={at(name) === 0}
                onClick={() => setMine((was) => was.filter((_, i) => i !== was.lastIndexOf(name)))}
                className="size-11 rounded-full border border-edge text-xl text-txt disabled:opacity-30"
              >
                −
              </button>
              <button
                type="button"
                aria-label={`Take a shot at ${name}`}
                disabled={left === 0 || at(name) >= most}
                onClick={() => setMine((was) => [...was, name])}
                className="size-11 rounded-full bg-fire text-xl font-semibold text-night disabled:opacity-30"
              >
                +
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={left > 0}
          onClick={() => {
            setLocked(true);
            window.scrollTo(0, 0);
          }}
          className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-50"
        >
          Lock it in
        </button>
        <p className="mt-3 text-center text-sm text-mute">
          Everybody else is doing the same, and some of them are looking at you.
        </p>
      </div>
    );
  }

  const shots: Record<string, string[]> = { [ME]: mine };
  for (const name of names) {
    // Everybody else in a pile, as many times each as the twist allows, and three drawn.
    const pile = everyone.filter((id) => id !== name).flatMap((id) => Array.from({ length: most }, () => id));
    shots[name] = seededOrder(pile, `${seed}:${name}`).slice(0, SHOTS);
  }
  const order = [...seededOrder(names, `${seed}:reveal`), ME];
  const readOut = order.slice(0, shown);
  const plates = platesLeft(everyone, Object.fromEntries(readOut.map((id) => [id, shots[id]])));

  if (shown > order.length) {
    const { [ME]: score, ...rivals } = plates;
    const atMe = names.filter((n) => shots[n].includes(ME));
    return (
      <SurfaceDone
        heading={score === 0 ? "No plates left" : `${score} of ${PLATES} plates left`}
        tone={score > 0 ? "gold" : "fire"}
        onSubmit={() => onDone({ score, rivals })}
      >
        {atMe.length === 0 ? "Nobody took a shot at you." : `${list(atMe)} took a shot at you. Now you know.`}
      </SurfaceDone>
    );
  }

  const last = readOut.at(-1);
  return (
    <div>
      <div
        role="status"
        className="flex min-h-32 flex-col items-center justify-center rounded-2xl border border-gold/50 bg-gold/10 p-5 text-center"
      >
        {last ? (
          <>
            <p className="font-display text-3xl text-sand">{last === ME ? "You" : last}</p>
            <p className="mt-2 text-lg text-txt">Shot at {spent(shots[last])}.</p>
          </>
        ) : (
          <p className="text-lg text-txt">The deadline has passed. Time to see who went where.</p>
        )}
      </div>
      <ul className="mt-4 space-y-2">
        {everyone.map((id) => (
          <li
            key={id}
            className={`flex items-center rounded-xl px-4 py-2 ${id === ME ? "bg-gold/15" : "bg-night-2"} ${
              plates[id] === 0 ? "opacity-50" : ""
            }`}
          >
            <span className={`flex-1 text-sand ${plates[id] === 0 ? "line-through" : ""}`}>{id === ME ? "You" : id}</span>
            <Plates left={plates[id]} />
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => setShown(shown + 1)}
        className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night"
      >
        {shown === 0 ? "Read out the first one" : shown < order.length ? "Next" : "How did I go?"}
      </button>
    </div>
  );
}

/** "Mia twice and you", from the shots as they were taken. */
function spent(targets: string[]): string {
  return list(
    [...new Set(targets)].map((id) => {
      const times = targets.filter((t) => t === id).length;
      return times === 1 ? id : `${id} ${times === 2 ? "twice" : "with all three"}`;
    }),
  );
}

function list(words: string[]): string {
  return words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

function Plates({ left }: { left: number }) {
  return (
    <span role="img" aria-label={`${left} of ${PLATES} plates`} className="flex gap-1.5">
      {Array.from({ length: PLATES }, (_, i) => (
        <span key={i} className={`size-4 rounded-full border-2 ${i < left ? "border-sand bg-sand" : "border-edge"}`} />
      ))}
    </span>
  );
}
