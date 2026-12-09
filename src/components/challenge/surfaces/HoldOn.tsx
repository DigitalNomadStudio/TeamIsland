"use client";

import { useEffect, useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

/**
 * Hold the Rope. Real immunity drama out of nothing but a finger and a counter.
 *
 * The live board is the point, not decoration: watching how many are still
 * holding, and for how long, is the entertainment, and it is why this one
 * belongs on a phone at all. It has to be there from the first second rather
 * than appearing when somebody drops.
 *
 * Leaving the app ends the go, which the PRD asks for, so the screen listens
 * for the tab going away as well as the finger coming off.
 */
export function HoldOn({
  rivals,
  onDone,
}: {
  rivals: { name: string; lastsMs: number }[];
  onDone: (result: SurfaceResult) => void;
}) {
  const [elapsed, setElapsed] = useState(0);
  const [holding, setHolding] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [result, setResult] = useState<SurfaceResult | null>(null);
  const startedAt = useRef<number | null>(null);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);

  function stopTicking() {
    if (ticker.current !== null) {
      clearInterval(ticker.current);
      ticker.current = null;
    }
  }

  function start() {
    if (startedAt.current !== null) return;
    // The clock is read here, in a handler, and never in a render.
    startedAt.current = nowMs();
    setHolding(true);
    setReason(null);
    ticker.current = setInterval(() => {
      if (startedAt.current !== null) setElapsed(nowMs() - startedAt.current);
    }, 100);
  }

  function end(why: string) {
    if (startedAt.current === null) return;
    const held = nowMs() - startedAt.current;
    stopTicking();
    startedAt.current = null;
    setHolding(false);
    setElapsed(held);
    setReason(why);
    setResult({ score: held, partial: held < 5_000 });
  }

  // Cleanup only. Nothing sets state in the effect body.
  useEffect(() => stopTicking, []);

  useEffect(() => {
    function away() {
      if (document.visibilityState === "hidden") end("You left the app.");
    }
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  });

  if (result) {
    const beat = rivals.filter((r) => r.lastsMs < result.score).length;
    return (
      <SurfaceDone heading={clock(result.score)} tone={beat > 3 ? "gold" : "fire"} onSubmit={() => onDone(result)}>
        <p>{reason}</p>
        <p className="mt-2 text-sm text-mute">
          {beat === rivals.length
            ? "Longer than everybody."
            : `Longer than ${beat} of ${rivals.length} of them.`}
        </p>
      </SurfaceDone>
    );
  }

  const stillUp = rivals.filter((r) => r.lastsMs > elapsed);
  const dropped = rivals
    .filter((r) => r.lastsMs <= elapsed)
    .sort((a, b) => b.lastsMs - a.lastsMs);

  return (
    <div>
      <button
        type="button"
        onPointerDown={start}
        onPointerUp={() => end("You lifted your finger.")}
        onPointerCancel={() => end("You lifted your finger.")}
        onPointerLeave={() => holding && end("Your finger came off the pad.")}
        className={`flex h-48 w-full touch-none flex-col items-center justify-center rounded-3xl border-2 transition select-none ${
          holding
            ? "border-gold bg-gold/15 shadow-[0_0_40px_var(--color-fire)]"
            : "border-edge bg-night-2"
        }`}
      >
        <span className="font-display text-6xl text-sand tabular-nums">{clock(elapsed)}</span>
        <span className="mt-2 text-sm text-mute">
          {holding ? "Keep holding" : reason ? "Your go is over" : "Press and hold"}
        </span>
      </button>

      {reason ? <p className="mt-3 text-center text-fire">{reason}</p> : null}

      <div className="mt-6 rounded-2xl border border-edge bg-night-2 p-4">
        <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">
          {stillUp.length} still holding
        </p>
        <ul className="mt-3 space-y-2">
          {stillUp.map((r) => (
            <li key={r.name} className="flex items-center justify-between text-sm">
              <span className="text-txt">{r.name}</span>
              <span className="flex items-center gap-2 text-mute tabular-nums">
                {clock(elapsed)}
                <span className="h-2 w-2 rounded-full bg-leaf" />
              </span>
            </li>
          ))}
          {dropped.map((r) => (
            <li
              key={r.name}
              className="flex items-center justify-between text-sm text-mute line-through"
            >
              <span>{r.name}</span>
              <span className="tabular-nums">{clock(r.lastsMs)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function clock(ms: number): string {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
