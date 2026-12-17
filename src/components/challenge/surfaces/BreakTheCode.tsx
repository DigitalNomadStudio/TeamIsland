"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { codeBroken, codeHints, codedLine, pretendScores } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

const ALPHABET = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

/**
 * Break the Code. Everybody gets the same line and the same hints in the same order, and
 * whoever needed the fewest wins. Keep asking and it all comes out, so nobody is stuck.
 */
export function BreakTheCode({
  seed,
  names,
  missesCount,
  onDone,
}: {
  seed: string;
  names: string[];
  /** The twist: a wrong guess is as dear as a hint. */
  missesCount: boolean;
  onDone: (result: SurfaceResult) => void;
}) {
  const [shown, setShown] = useState(false);
  const [typed, setTyped] = useState("");
  const [misses, setMisses] = useState(0);
  /** How many hints they have asked for. */
  const [asked, setAsked] = useState(0);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef<number | null>(null);

  const line = codedLine(seed);
  const hints = codeHints(line);
  const given = hints.slice(0, asked);
  const known = new Set(given.flatMap((h) => h.letters));
  const key = given.some((h) => h.key);
  const real = (letter: string) => ALPHABET[(ALPHABET.indexOf(letter) - line.shift + 26) % 26];

  function guess() {
    if (typed.trim() === "") return;
    if (!codeBroken(line, typed)) return setMisses(misses + 1);
    setResult({
      score: asked + (missesCount ? misses : 0),
      secondary: nowMs() - (startedAt.current ?? nowMs()),
      rivals: pretendScores(seed, names, 1, 7),
    });
    window.scrollTo(0, 0);
  }

  if (result) {
    return (
      <SurfaceDone
        heading={asked === 0 ? "Cracked it, no hints" : `Cracked it with ${asked} ${asked === 1 ? "hint" : "hints"}`}
        tone={asked <= 3 ? "gold" : "fire"}
        onSubmit={() => onDone(result)}
      >
        <p className="text-sand">&ldquo;{line.plain}.&rdquo;</p>
        {missesCount && misses > 0 ? (
          <p className="mt-2 text-sm text-mute">
            And {misses} wrong {misses === 1 ? "guess" : "guesses"}, so that&apos;s {result.score} against you.
          </p>
        ) : null}
      </SurfaceDone>
    );
  }

  if (!shown) {
    return (
      <div>
        <p className="text-lg leading-snug text-txt">
          It&apos;s one sentence. Every letter has been swapped for another one, and they have all moved the same number of
          places along the alphabet.
        </p>
        <p className="mt-3 text-lg leading-snug text-txt">
          Stuck? Tap for a hint, as often as you need. Whoever uses the fewest wins.
        </p>
        <button
          type="button"
          onClick={() => {
            startedAt.current = nowMs();
            setShown(true);
            window.scrollTo(0, 0);
          }}
          className="mt-6 w-full rounded-full bg-fire py-4 font-semibold text-night"
        >
          Show me the code
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        guess();
      }}
    >
      <div className="rounded-2xl border border-gold/40 bg-night-2 p-4">
        <p className="sr-only">{line.coded}</p>
        <div aria-hidden className="flex flex-wrap justify-center gap-x-5 gap-y-3 font-mono">
          {line.coded.split(" ").map((word, w) => (
            <span key={w} className="flex">
              {[...word].map((letter, i) => (
                <span key={i} className="flex w-6 flex-col items-center leading-tight">
                  <span className={`text-xl font-bold ${known.has(letter) ? "text-leaf" : "text-edge"}`}>
                    {known.has(letter) ? real(letter) : "_"}
                  </span>
                  <span className={`text-lg ${known.has(letter) ? "text-mute/60" : "font-semibold text-sand"}`}>{letter}</span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      {key ? (
        <div className="mt-3 rounded-2xl border border-edge p-3">
          <p className="text-center text-sm text-mute">Find the code letter. The real one is above it.</p>
          <div className="mt-2 grid grid-cols-13 gap-y-2 text-center font-mono text-sm">
            {ALPHABET.map((letter) => (
              <span key={letter} className="flex flex-col leading-tight">
                <span className="font-bold text-leaf">{real(letter)}</span>
                <span className="text-mute">{letter}</span>
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p aria-hidden className="mt-3 text-center font-mono text-sm tracking-wider text-mute">
          {ALPHABET.join("")}
        </p>
      )}

      <div className="mt-4 rounded-2xl border border-edge bg-night-2 p-4">
        <p role="status" className="min-h-6 text-sand">
          {given.at(-1)?.say ?? "No hints yet. Have a think first."}
        </p>
        {asked < hints.length ? (
          <button
            type="button"
            onClick={() => setAsked(asked + 1)}
            className="mt-3 w-full rounded-full border border-gold py-3 font-semibold text-gold"
          >
            {asked === 0 ? "Give me a hint" : "Another hint"}
          </button>
        ) : null}
        <p className="mt-2 text-center text-sm text-mute">
          {asked === hints.length ? "That's all of them. " : ""}
          {asked} {asked === 1 ? "hint" : "hints"} used
        </p>
      </div>

      <label htmlFor="code-guess" className="mt-5 block text-txt">
        What does it say?
      </label>
      <textarea
        id="code-guess"
        rows={2}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        className="mt-2 w-full rounded-xl border border-edge bg-night p-3 text-lg text-txt"
      />
      {misses > 0 ? (
        <p role="status" className="mt-2 text-sm text-fire">
          Not it.{" "}
          {missesCount
            ? `${misses} wrong so far, and each one counts as a hint.`
            : "Wrong guesses don't count against you. Have another go."}
        </p>
      ) : null}
      <button type="submit" className="mt-4 w-full rounded-full bg-fire py-4 font-semibold text-night">
        That&apos;s it
      </button>
      <p className="mt-4 text-center text-sm text-mute">
        {missesCount ? "A wrong guess counts as a hint. " : ""}Capitals and full stops don&apos;t matter.
      </p>
    </form>
  );
}
