"use client";

import { useEffect, useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { pretendScores, steadyDrift, steadyRing } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

/** Long enough to get the phone level before it counts. */
const READY_MS = 3_000;
/** How many degrees of tilt the edge of the dial stands for. */
const DIAL = 24;

const NEEDS_A_PHONE = "This one needs a phone. Nothing here can feel itself tip.";

type Reading = { x: number; y: number };
/** iPhones ask before they let a page feel the phone tip, and only straight after a tap. */
type Asks = { requestPermission?: () => Promise<"granted" | "denied"> };

/**
 * Steady Hands. The marker rolls the way the phone tips, and wanders by itself as well,
 * so a phone on a table loses and a hand that corrects for it wins. Best go counts.
 */
export function SteadyHands({
  seed,
  names,
  onDone,
}: {
  seed: string;
  names: string[];
  onDone: (result: SurfaceResult) => void;
}) {
  const [view, setView] = useState<{ at: Reading; ms: number } | null>(null);
  const [goes, setGoes] = useState<number[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  /** Ends the go in progress: the sensor, the drawing and the screen staying on. */
  const stop = useRef<() => void>(() => {});

  // Cleanup only. Nothing sets state in the effect body.
  useEffect(() => {
    const ending = stop;
    return () => ending.current();
  }, []);

  async function start() {
    setProblem(null);
    if (typeof DeviceOrientationEvent === "undefined") return setProblem(NEEDS_A_PHONE);
    const asks = DeviceOrientationEvent as unknown as Asks;
    if (asks.requestPermission) {
      const said = await asks.requestPermission().catch(() => "denied" as const);
      if (said !== "granted") {
        return setProblem("We weren't allowed to feel the phone tip. On a phone, close the page, open it again, and say yes when it asks.");
      }
    }

    let tilt: Reading | null = null;
    let frame = 0;
    let over = false;
    let awake: WakeLockSentinel | null = null;

    const feel = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      // Turned on its side, the phone's idea of right is the screen's idea of up.
      const turn = ((screen.orientation?.angle ?? 0) * Math.PI) / 180;
      const x = e.gamma * Math.cos(turn) + e.beta * Math.sin(turn);
      const y = e.beta * Math.cos(turn) - e.gamma * Math.sin(turn);
      tilt = tilt ? { x: tilt.x * 0.6 + x * 0.4, y: tilt.y * 0.6 + y * 0.4 } : { x, y };
    };

    stop.current = () => {
      over = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("deviceorientation", feel);
      void awake?.release().catch(() => {});
    };

    window.addEventListener("deviceorientation", feel);
    // Nobody is touching the screen, so without this it would go dark half way through.
    navigator.wakeLock
      ?.request("screen")
      .then((lock) => {
        if (over) void lock.release().catch(() => {});
        else awake = lock;
      })
      .catch(() => {});

    const from = nowMs() + READY_MS;
    let last = nowMs();

    const step = () => {
      const now = nowMs();
      const ms = now - from;
      if (ms >= 0 && tilt === null) {
        stop.current();
        setView(null);
        setProblem(NEEDS_A_PHONE);
        return;
      }
      const drift = steadyDrift(seed, ms);
      const at = { x: (tilt?.x ?? 0) + drift.x, y: (tilt?.y ?? 0) + drift.y };
      // Nothing is drawn while the app is out of sight, so a long gap means they left.
      const left = now - last > 1_500;
      if (ms >= 0 && (left || Math.hypot(at.x, at.y) > steadyRing(ms))) {
        stop.current();
        setView(null);
        setGoes((was) => [...was, Math.max(0, left ? last - from : ms)]);
        return;
      }
      last = now;
      setView({ at, ms });
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  const best = Math.max(0, ...goes);

  if (sent) {
    return (
      <SurfaceDone
        heading={`${secs(best)} seconds`}
        tone="gold"
        onSubmit={() => onDone({ score: best, rivals: pretendScores(seed, names, 6_000, 55_000) })}
      >
        Your best of {goes.length} {goes.length === 1 ? "go" : "goes"}.
      </SurfaceDone>
    );
  }

  const ring = steadyRing(view?.ms ?? 0);
  const spot = (n: number) => 50 + Math.max(-1, Math.min(1, n / DIAL)) * 46;
  const close = view !== null && Math.hypot(view.at.x, view.at.y) > ring * 0.7;

  let big = goes.length > 0 ? secs(goes[goes.length - 1]) : "0.0";
  let words = goes.length > 0 ? `It tipped. Your best is ${secs(best)} seconds.` : "Hold the phone flat, screen up";
  if (view) {
    big = view.ms < 0 ? String(Math.ceil(-view.ms / 1000)) : secs(view.ms);
    words = view.ms < 0 ? "Get it level" : "Keep it in the ring";
  }

  return (
    <div className="select-none">
      <svg
        viewBox="0 0 100 100"
        role="img"
        aria-label="A dial with a ring in the middle and a marker that rolls when the phone tips"
        className="mx-auto w-full max-w-72"
      >
        <circle cx="50" cy="50" r="48" fill="var(--color-night-2)" stroke="var(--color-edge)" />
        <circle
          cx="50"
          cy="50"
          r={(ring / DIAL) * 46}
          fill="rgb(255 181 46 / 0.12)"
          stroke={close ? "var(--color-fire)" : "var(--color-gold)"}
          strokeWidth="1.5"
        />
        <circle
          cx={spot(view?.at.x ?? 0)}
          cy={spot(view?.at.y ?? 0)}
          r="4"
          fill={close ? "var(--color-fire)" : "var(--color-sand)"}
        />
      </svg>

      <p className="mt-3 text-center font-display text-5xl text-sand tabular-nums">{big}</p>
      <p role="status" className="mt-1 text-center text-sm text-mute">
        {words}
      </p>
      {problem ? <p className="mt-3 rounded-xl border border-fire p-3 text-sm text-fire">{problem}</p> : null}

      {view ? null : (
        <div className="mt-5 grid gap-3">
          <button
            type="button"
            onClick={() => void start()}
            className="w-full rounded-full bg-fire py-4 font-semibold text-night"
          >
            {goes.length > 0 ? "Go again" : "I'm holding it flat"}
          </button>
          {goes.length > 0 ? (
            <button
              type="button"
              onClick={() => setSent(true)}
              className="w-full rounded-full border border-gold py-3 text-gold"
            >
              My best will do
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function secs(ms: number): string {
  return (ms / 1000).toFixed(1);
}
