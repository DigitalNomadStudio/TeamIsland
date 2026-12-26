"use client";

import { useEffect, useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { EEL_HINT_MS, EEL_WRONG_MS, eelHint, eelInTheWay, stoppedShort, type EelPool } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { EelPoolView } from "./EelPoolView";
import { PuzzleButtons, hintCount, spoken } from "./PuzzleButtons";
import { SurfaceDone } from "./SurfaceDone";

/** Long enough to watch the last one go before the time comes up. */
const LAST_SWIM_MS = 900;

/**
 * Free the Eels. Hidden until the clock starts, like the other puzzles. An eel is gone as
 * soon as it is tapped, and the swimming is only for show, so nobody waits on it.
 */
export function FreeTheEels({ pool, onDone }: { pool: EelPool; onDone: (result: SurfaceResult) => void }) {
  const [gone, setGone] = useState<ReadonlySet<number>>(new Set());
  const [started, setStarted] = useState(false);
  const [stuck, setStuck] = useState<{ eel: number; by: number; go: number } | null>(null);
  const [wrong, setWrong] = useState(0);
  const [hints, setHints] = useState(0);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const [over, setOver] = useState(false);
  const startedAt = useRef(0);
  const top = useRef<HTMLDivElement>(null);
  const last = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(last.current), []);

  const total = pool.eels.length;
  const left = total - gone.size;
  const added = wrong * EEL_WRONG_MS + hints * EEL_HINT_MS;
  const wrongTaps = `${wrong} wrong ${wrong === 1 ? "tap" : "taps"}`;

  function start() {
    // The clock is read here, in a handler, and never in a render.
    startedAt.current = nowMs();
    setStarted(true);
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  }

  function letOut(eel: number, addedNow: number) {
    const next = new Set([...gone, eel]);
    setGone(next);
    setStuck(null);
    if (next.size < total) return;
    setResult({ score: nowMs() - startedAt.current + addedNow, secondary: wrong });
    last.current = setTimeout(() => setOver(true), LAST_SWIM_MS);
  }

  function tap(eel: number) {
    if (result || gone.has(eel)) return;
    const by = eelInTheWay(pool, gone, eel);
    if (by === null) return letOut(eel, added);
    setWrong(wrong + 1);
    setStuck({ eel, by, go: wrong });
  }

  function hint() {
    const eel = eelHint(pool, gone);
    if (result || eel === null) return;
    setHints(hints + 1);
    letOut(eel, added + EEL_HINT_MS);
  }

  if (!started) {
    return (
      <div>
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-center text-lg text-txt">
          {total} eels to let out. The clock starts when you see them.
        </p>
        <button type="button" onClick={start} className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night">
          Show me the pool
        </button>
      </div>
    );
  }

  if (result && over) {
    const extras = [wrong > 0 ? wrongTaps : "", hints > 0 ? hintCount(hints) : ""].filter(Boolean).join(" and ");
    return (
      <SurfaceDone
        heading={result.partial ? `${gone.size} of ${total} out` : spoken(result.score)}
        tone={result.partial ? "fire" : "gold"}
        onSubmit={() => onDone(result)}
      >
        {result.partial
          ? "You stopped before the end. Anybody who finishes is ahead of you."
          : `Every eel is out.${extras ? ` That is with ${spoken(added)} added for ${extras}.` : " Not one wrong tap."}`}
      </SurfaceDone>
    );
  }

  return (
    <div ref={top}>
      <div className="mb-3 flex items-baseline justify-between text-sm text-mute">
        <p role="status">{left === 1 ? "1 eel left" : `${left} eels left`}</p>
        <p>{added > 0 ? `${spoken(added)} added` : "No time added"}</p>
      </div>
      <EelPoolView pool={pool} gone={gone} leaving={gone} stuck={stuck} onTap={tap} />
      <p role="status" className={`mt-3 text-center text-sm ${stuck ? "font-semibold text-fire" : "text-mute"}`}>
        {stuck ? `Something's in its way. ${EEL_WRONG_MS / 1000} seconds added.` : "Tap an eel with a clear way out."}
      </p>
      {result ? null : (
        <PuzzleButtons
          hintSays={`It lets one eel out, and adds ${EEL_HINT_MS / 1000} seconds.`}
          onHint={hint}
          onStop={() => {
            setResult({ score: stoppedShort(left), secondary: wrong, partial: true });
            setOver(true);
          }}
        />
      )}
    </div>
  );
}
