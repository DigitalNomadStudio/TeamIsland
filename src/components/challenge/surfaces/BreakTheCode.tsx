"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { CODE_MISS_MS, codeBroken, type CodedLine } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

/**
 * Break the Code. Everybody gets the same line, and the clock starts when it is shown
 * rather than when the drop lands, so nobody loses for being at work.
 */
export function BreakTheCode({
  line,
  oneGuess,
  onDone,
}: {
  line: CodedLine;
  /** The twist: the first guess is the only one. */
  oneGuess: boolean;
  onDone: (result: SurfaceResult) => void;
}) {
  const [shown, setShown] = useState(false);
  const [typed, setTyped] = useState("");
  const [misses, setMisses] = useState(0);
  const [end, setEnd] = useState<{ cracked: boolean; result: SurfaceResult } | null>(null);
  const startedAt = useRef<number | null>(null);

  function show() {
    startedAt.current = nowMs();
    setShown(true);
  }

  function finish(cracked: boolean, wrong: number) {
    const score = nowMs() - (startedAt.current ?? nowMs()) + wrong * CODE_MISS_MS;
    setEnd({ cracked, result: { score, secondary: wrong, partial: !cracked } });
  }

  function guess() {
    if (typed.trim() === "") return;
    if (codeBroken(line, typed)) return finish(true, misses);
    setMisses(misses + 1);
    if (oneGuess) finish(false, misses + 1);
  }

  if (end) {
    return (
      <SurfaceDone
        heading={end.cracked ? "Cracked it" : "Not this time"}
        tone={end.cracked ? "gold" : "fire"}
        onSubmit={() => onDone(end.result)}
      >
        <p className="text-sand">&ldquo;{line.plain}.&rdquo;</p>
        <p className="mt-2 text-sm text-mute">
          Every letter had moved {line.shift} places along the alphabet.
          {end.cracked && misses > 0 ? ` You got ${misses} wrong first, and each one added a minute.` : ""}
        </p>
      </SurfaceDone>
    );
  }

  if (!shown) {
    return (
      <div>
        <p className="text-txt">
          The clock starts when you see the code. Every letter has been swapped for another one, and they have all moved
          the same number of places along the alphabet.
        </p>
        <button type="button" onClick={show} className="mt-6 w-full rounded-full bg-fire py-4 font-semibold text-night">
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
      <p className="rounded-2xl border border-gold/40 bg-night-2 p-5 text-center font-mono text-xl leading-relaxed font-semibold tracking-widest text-sand">
        {line.coded}
      </p>
      <p aria-hidden className="mt-3 text-center font-mono text-sm tracking-wider text-mute">
        ABCDEFGHIJKLMNOPQRSTUVWXYZ
      </p>

      <label htmlFor="code-guess" className="mt-5 block text-sm text-txt">
        What does it say?
      </label>
      <textarea
        id="code-guess"
        rows={3}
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
          Not it. {misses === 1 ? "That cost you a minute." : `${misses} wrong so far, a minute for each.`}
        </p>
      ) : null}
      <button type="submit" className="mt-4 w-full rounded-full bg-fire py-4 font-semibold text-night">
        That&apos;s it
      </button>
      <button
        type="button"
        onClick={() => finish(false, misses)}
        className="mt-3 w-full rounded-full border border-edge py-3 text-txt"
      >
        I give up
      </button>
      <p className="mt-4 text-center text-sm text-mute">
        {oneGuess
          ? "You get one guess, so be sure."
          : "A wrong guess adds a minute. Capitals and full stops don't matter."}
      </p>
    </form>
  );
}
