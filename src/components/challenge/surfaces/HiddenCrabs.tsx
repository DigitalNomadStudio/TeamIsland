"use client";

import { useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { CRAB_HINT_MS, CRAB_WRONG_MS, crabHint, crabRulesOut, stoppedShort, type CrabBeach } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { CrabBeachView } from "./CrabBeachView";
import { PuzzleButtons, hintCount, spoken } from "./PuzzleButtons";
import { SurfaceDone } from "./SurfaceDone";

/**
 * Hidden Crabs. Tap to cross a square out, and tap it again to dig. A crab that is found
 * crosses out everywhere it rules out, so the thinking is the game and not the tapping.
 */
export function HiddenCrabs({ beach, onDone }: { beach: CrabBeach; onDone: (result: SurfaceResult) => void }) {
  const [started, setStarted] = useState(false);
  const [found, setFound] = useState<number[]>([]);
  /** Their own crosses, in the order they made them, so the last can be taken back. */
  const [mine, setMine] = useState<number[]>([]);
  /** Dug, with nothing there. These stay crossed out. */
  const [empty, setEmpty] = useState<number[]>([]);
  const [wrong, setWrong] = useState<{ at: number; go: number } | null>(null);
  const [hints, setHints] = useState(0);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef(0);
  const top = useRef<HTMLDivElement>(null);

  const ruledOut = new Set([...empty, ...found.flatMap((c) => crabRulesOut(beach, c))]);
  const undo = mine.filter((c) => !ruledOut.has(c) && !found.includes(c));
  const left = beach.side - found.length;
  const added = empty.length * CRAB_WRONG_MS + hints * CRAB_HINT_MS;
  const digs = `${empty.length} wrong ${empty.length === 1 ? "dig" : "digs"}`;

  function start() {
    // The clock is read here, in a handler, and never in a render.
    startedAt.current = nowMs();
    setStarted(true);
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  }

  function find(at: number, addedNow: number) {
    const next = [...found, at];
    setFound(next);
    setWrong(null);
    if (next.length === beach.side) {
      setResult({ score: nowMs() - startedAt.current + addedNow, secondary: empty.length });
    }
  }

  function tap(at: number) {
    // Nothing to be gained from a square that's already known, so it can't cost them either.
    if (found.includes(at) || ruledOut.has(at)) return;
    if (!mine.includes(at)) {
      setWrong(null);
      setMine([...mine, at]);
      return;
    }
    if (beach.crabs.includes(at)) return find(at, added);
    setEmpty([...empty, at]);
    setWrong({ at, go: empty.length });
  }

  function hint() {
    const at = crabHint(beach, found);
    if (at === null) return;
    setHints(hints + 1);
    find(at, added + CRAB_HINT_MS);
  }

  const picture = <CrabBeachView beach={beach} found={found} crossed={new Set([...ruledOut, ...mine])} wrong={wrong} onTap={result ? undefined : tap} />;

  if (!started) {
    return (
      <div>
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-center text-lg text-txt">
          {beach.side} crabs to find. The clock starts when you see the beach.
        </p>
        <button type="button" onClick={start} className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night">
          Show me the beach
        </button>
      </div>
    );
  }

  if (result) {
    const extras = [empty.length > 0 ? digs : "", hints > 0 ? hintCount(hints) : ""].filter(Boolean).join(" and ");
    return (
      <div>
        <SurfaceDone
          heading={result.partial ? `${found.length} of ${beach.side} found` : spoken(result.score)}
          tone={result.partial ? "fire" : "gold"}
          onSubmit={() => onDone(result)}
        >
          {result.partial
            ? "You stopped before the end. Anybody who finishes is ahead of you."
            : `Every crab found.${extras ? ` That is with ${spoken(added)} added for ${extras}.` : " Not one wrong dig."}`}
        </SurfaceDone>
        <div className="@container mt-5" aria-hidden>
          {picture}
        </div>
      </div>
    );
  }

  return (
    <div ref={top}>
      <div className="mb-3 flex items-baseline justify-between text-sm text-mute">
        <p role="status">{left === 1 ? "1 crab left" : `${left} crabs left`}</p>
        <p>{added > 0 ? `${spoken(added)} added` : "No time added"}</p>
      </div>
      <ul className="mb-3 grid grid-cols-3 gap-2 text-center text-xs leading-tight font-semibold text-sand">
        {["One in every colour", "One in every row and column", "Crabs never touch"].map((rule) => (
          <li key={rule} className="flex items-center justify-center rounded-lg border border-edge bg-night-2 px-1 py-2">
            {rule}
          </li>
        ))}
      </ul>
      <div className="@container">{picture}</div>
      <p role="status" className={`mt-3 text-center text-sm ${wrong ? "font-semibold text-fire" : "text-mute"}`}>
        {wrong ? `No crab there. ${CRAB_WRONG_MS / 1000} seconds added.` : "Tap to cross out. Tap again to dig."}
      </p>
      {undo.length > 0 ? (
        <button
          type="button"
          onClick={() => setMine(mine.filter((c) => c !== undo.at(-1)))}
          className="mx-auto mt-1 block min-h-11 px-4 text-sm font-semibold text-gold underline underline-offset-4"
        >
          Take back my last cross
        </button>
      ) : null}
      <PuzzleButtons
        hintSays={`It finds one crab, and adds ${CRAB_HINT_MS / 1000} seconds.`}
        onHint={hint}
        onStop={() => setResult({ score: stoppedShort(left), secondary: empty.length, partial: true })}
      />
    </div>
  );
}
