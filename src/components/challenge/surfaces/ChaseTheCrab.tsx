"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { nowMs } from "@/modules/game-core";
import { CRAB_REACH, crabMs, crabSpots, pretendScores } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

interface View {
  /** How many have been sent home. The next one is up. */
  caught: number;
  ms: number;
  /** How much of this crab's time is left, 1 down to 0. */
  left: number;
}

/**
 * Chase the Crab. One finger, down the whole time. The finger sends a crab home by
 * sliding onto it, and the next one is up straight away with less time to get there.
 * This is one go. The three goes are dealt with outside it.
 */
export function ChaseTheCrab({
  seed,
  names,
  onDone,
}: {
  seed: string;
  names: string[];
  onDone: (result: SurfaceResult) => void;
}) {
  const [view, setView] = useState<View | null>(null);
  const [over, setOver] = useState<{ ms: number; caught: number; why: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  /** The go in progress: whose finger it is, and the crab that is up. */
  const run = useRef<{ finger: number; from: number; caught: number; poppedAt: number; frame: number } | null>(null);
  const spots = crabSpots(seed);

  // The whole box in view before they touch it. Nothing sets state in the effect body.
  useEffect(() => {
    box.current?.scrollIntoView({ block: "center" });
    const left = () => {
      if (document.visibilityState === "hidden") end("You left the app.");
    };
    document.addEventListener("visibilitychange", left);
    return () => {
      document.removeEventListener("visibilitychange", left);
      if (run.current) cancelAnimationFrame(run.current.frame);
      run.current = null;
    };
  }, []);

  function end(why: string, at = nowMs()) {
    const go = run.current;
    if (!go) return;
    cancelAnimationFrame(go.frame);
    run.current = null;
    setOver({ ms: at - go.from, caught: go.caught, why });
    window.scrollTo(0, 0);
  }

  function tick() {
    const go = run.current;
    if (!go) return;
    const now = nowMs();
    const allowed = crabMs(go.poppedAt - go.from);
    if (now - go.poppedAt >= allowed) return end("That one got away.", go.poppedAt + allowed);
    setView({ caught: go.caught, ms: now - go.from, left: 1 - (now - go.poppedAt) / allowed });
    go.frame = requestAnimationFrame(tick);
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    // A second finger does nothing. The first one has to do all the running.
    if (run.current || over) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = nowMs();
    run.current = { finger: e.pointerId, from: now, caught: 0, poppedAt: now, frame: 0 };
    run.current.frame = requestAnimationFrame(tick);
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const go = run.current;
    if (!go || go.finger !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const spot = spots[go.caught % spots.length];
    const x = ((e.clientX - rect.left) / rect.width) * 100 - spot.x;
    const y = ((e.clientY - rect.top) / rect.height) * 100 - spot.y;
    if (Math.hypot(x, y) > CRAB_REACH) return;
    go.caught += 1;
    go.poppedAt = nowMs();
  }

  function up(e: PointerEvent<HTMLDivElement>) {
    if (run.current?.finger === e.pointerId) end("You lifted your finger.");
  }

  if (over) {
    const result = {
      score: over.ms,
      secondary: over.caught,
      rivals: pretendScores(seed, names, 14_000, 48_000),
    };
    return (
      <SurfaceDone
        heading={`${(over.ms / 1000).toFixed(1)} seconds`}
        tone={over.ms >= 30_000 ? "gold" : "fire"}
        onSubmit={() => onDone(result)}
        onStop={() => onDone({ ...result, stop: true })}
      >
        <p>{over.why}</p>
        <p className="mt-1">
          {over.caught} {over.caught === 1 ? "crab" : "crabs"} sent home.
        </p>
      </SurfaceDone>
    );
  }

  const spot = view ? spots[view.caught % spots.length] : null;
  const hurry = view !== null && view.left < 0.35;

  return (
    <div className="select-none [-webkit-touch-callout:none]">
      <div className="flex items-baseline justify-between px-1">
        <p className="font-display text-4xl text-sand tabular-nums">{((view?.ms ?? 0) / 1000).toFixed(1)}</p>
        <p className="text-mute tabular-nums">{view?.caught ?? 0} sent home</p>
      </div>
      <div
        ref={box}
        role="application"
        aria-label="A square of sand. Hold a finger on it and slide onto each crab that pops up."
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative mt-2 aspect-square w-full touch-none overflow-hidden rounded-3xl border-2 ${
          view ? "border-gold bg-gold/10" : "border-edge bg-night-2"
        }`}
      >
        {spot ? (
          <span
            className={`pointer-events-none absolute flex size-[26%] -translate-1/2 items-center justify-center rounded-full border-4 text-5xl ${
              hurry ? "border-fire bg-fire/20" : "border-gold bg-night/60"
            }`}
            style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
          >
            <span
              className={`absolute inset-0 rounded-full ${hurry ? "bg-fire/40" : "bg-gold/30"}`}
              style={{ transform: `scale(${view?.left ?? 0})` }}
            />
            <span className="relative">🦀</span>
          </span>
        ) : (
          <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
            <span className="text-5xl">👆</span>
            <span className="text-lg text-sand">Put your finger here and keep it down</span>
            <span className="text-sm text-mute">It starts as soon as you touch it</span>
          </span>
        )}
      </div>
      <p className="mt-3 text-center text-sm text-mute">Slide onto the crab before its circle closes. Don&apos;t lift.</p>
    </div>
  );
}
