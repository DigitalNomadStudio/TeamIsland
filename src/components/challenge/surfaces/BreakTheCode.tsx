"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { CIPHER_WRONG_MS, cipherScore, cipherSolved, type CipherPuzzle } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

const ALPHABET = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

/**
 * Break the Code. The screen keeps track of what you have worked out and swaps
 * the letters in as you go, unless the twist is that nothing gets written down,
 * in which case there is the line, your head and a box to type in.
 */
export function BreakTheCode({
  puzzle,
  noNotes,
  oneGuess,
  onDone,
}: {
  puzzle: CipherPuzzle;
  noNotes: boolean;
  oneGuess: boolean;
  onDone: (result: SurfaceResult) => void;
}) {
  const [running, setRunning] = useState(false);
  /** What each letter in the line stands for, as far as the player has got. */
  const [means, setMeans] = useState<Record<string, string>>({});
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState(0);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef(0);

  const words = puzzle.line.split(" ");
  const worked = words.map((w) => [...w].map((ch) => means[ch] ?? "·").join(""));
  // The key word never turns into anything, so one word can be left unfinished.
  const ready = noNotes ? typed.trim().length > 0 : worked.filter((w) => w.includes("·")).length <= 1;

  function start() {
    startedAt.current = nowMs();
    setRunning(true);
  }

  function finish(misses: number, solved: boolean) {
    const elapsed = nowMs() - startedAt.current;
    setResult({ score: cipherScore(elapsed, misses), secondary: misses, partial: !solved });
  }

  function guess() {
    if (!ready || result) return;
    if (cipherSolved(noNotes ? typed : worked.join(" "), puzzle)) {
      finish(wrong, true);
      return;
    }
    setWrong(wrong + 1);
    if (oneGuess) finish(wrong + 1, false);
  }

  function choose(letter: string) {
    if (!picked) return;
    // One letter stands for one letter, so taking it off somewhere else is a move too.
    const next = Object.fromEntries(Object.entries(means).filter(([, v]) => v !== letter));
    setMeans({ ...next, [picked]: letter });
    setPicked(null);
  }

  if (result) {
    return (
      <SurfaceDone
        heading={result.partial ? "It kept its secret" : minutes(result.score)}
        tone={result.partial ? "fire" : "gold"}
        onSubmit={() => onDone(result)}
      >
        {result.partial ? (
          "That goes in below everybody who cracked it, and above everybody who never tried."
        ) : (
          <>
            <p className="text-sand">{puzzle.answer.toLowerCase()}</p>
            {wrong > 0 ? (
              <p className="mt-2 text-sm text-mute">
                That is with {(wrong * CIPHER_WRONG_MS) / 1000} seconds added for {wrong} wrong{" "}
                {wrong === 1 ? "guess" : "guesses"}.
              </p>
            ) : null}
          </>
        )}
      </SurfaceDone>
    );
  }

  if (!running) {
    return (
      <div className="rounded-2xl border border-edge bg-night-2 p-6 text-center">
        <p className="text-txt">
          One word in the line is real, and it is the key. The swapped alphabet starts with that word and
          carries on with the letters it did not use.
        </p>
        <p className="mt-3 text-sm text-mute">
          So if the key was CAT, then A is written as C, B as A, C as T, D as B, E as D, and on from there.
        </p>
        <button type="button" onClick={start} className="mt-5 w-full rounded-full bg-fire py-3 font-semibold text-night">
          Show me the line
        </button>
        <p className="mt-3 text-sm text-mute">The clock starts when you do.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap gap-x-4 gap-y-3 rounded-2xl border border-edge bg-night-2 p-4">
        {words.map((word, w) => (
          <span key={w} className="flex">
            {[...word].map((ch, i) =>
              noNotes ? (
                <span key={i} className="w-5 text-center font-mono text-lg text-sand">
                  {ch}
                </span>
              ) : (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPicked(picked === ch ? null : ch)}
                  aria-label={`${ch}${means[ch] ? `, which you have as ${means[ch]}` : ""}`}
                  className={`flex h-12 w-6 flex-col items-center justify-center rounded ${
                    picked === ch ? "bg-gold/25" : ""
                  }`}
                >
                  <span className="font-mono text-lg leading-none text-sand">{ch}</span>
                  <span className="mt-1 font-mono text-sm leading-none text-gold">{means[ch] ?? "·"}</span>
                </button>
              ),
            )}
          </span>
        ))}
      </div>

      {noNotes ? (
        <label className="mt-4 block text-sm text-mute">
          The sentence
          <textarea
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            rows={3}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="mt-1 w-full rounded-xl border border-edge bg-night-2 p-3 text-base text-txt"
          />
        </label>
      ) : (
        <>
          <p className="mt-4 text-sm text-mute">
            {picked ? `What does ${picked} stand for?` : "Tap a letter in the line, then say what it stands for."}
          </p>
          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {ALPHABET.map((letter) => {
              const from = Object.keys(means).find((k) => means[k] === letter);
              return (
                <button
                  key={letter}
                  type="button"
                  disabled={!picked}
                  onClick={() => choose(letter)}
                  className={`flex h-12 flex-col items-center justify-center rounded-lg border text-sand disabled:opacity-60 ${
                    from ? "border-gold/60 bg-gold/10" : "border-edge bg-night-2"
                  }`}
                >
                  <span className="leading-none">{letter}</span>
                  <span className="mt-1 text-[0.65rem] leading-none text-mute">{from ?? " "}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      <button
        type="button"
        disabled={!ready}
        onClick={guess}
        className="mt-5 w-full rounded-full bg-fire py-3 font-semibold text-night disabled:opacity-40"
      >
        That is the sentence
      </button>
      <p className={`mt-3 text-center text-sm ${wrong > 0 ? "text-fire" : "text-mute"}`}>
        {oneGuess
          ? "Your first guess is the one that counts."
          : wrong > 0
            ? `Not it. ${(wrong * CIPHER_WRONG_MS) / 1000} seconds added so far.`
            : `A wrong guess adds ${CIPHER_WRONG_MS / 1000} seconds. The key word can stay unfinished.`}
      </p>
      <button
        type="button"
        onClick={() => finish(wrong, false)}
        className="mt-4 w-full py-2 text-sm text-mute underline"
      >
        I am beaten. Stop the clock.
      </button>
    </div>
  );
}

function minutes(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
