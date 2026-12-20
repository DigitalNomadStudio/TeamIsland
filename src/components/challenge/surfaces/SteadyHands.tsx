"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { nowMs } from "@/modules/game-core";
import { MARKER_AT_REST, drift, insideRing, stepMarker, tiltFrom, type Marker } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";

/** Long enough for a phone with a tilt sensor to say so. */
const LISTEN_MS = 700;
/** Time to get it level before the marker is let go. */
const LEVEL_MS = 1_500;
/** Under this it was a slip and not a go. */
const REAL_GO_MS = 3_000;

type AsksFirst = { requestPermission?: () => Promise<"granted" | "denied"> };

/**
 * Steady Hands. Tilting the phone rolls the marker, and the drift on it gets
 * stronger the longer it lasts. As many goes as you like, and the best one is
 * what goes in.
 *
 * Some phones will not say which way they are tipped, and a computer cannot. For
 * those the ring itself is the control: press where you want the marker pushed.
 */
export function SteadyHands({ seed, onDone }: { seed: string; onDone: (result: SurfaceResult) => void }) {
  const [push] = useState(() => drift(seed));
  const [phase, setPhase] = useState<"ready" | "levelling" | "running">("ready");
  const [byFinger, setByFinger] = useState(false);
  const [marker, setMarker] = useState<Marker>(MARKER_AT_REST);
  const [elapsed, setElapsed] = useState(0);
  const [goes, setGoes] = useState<number[]>([]);
  const [why, setWhy] = useState<string | null>(null);

  const tilt = useRef({ x: 0, y: 0 });
  const heard = useRef(false);
  const fingers = useRef(false);
  const frame = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedAt = useRef<number | null>(null);

  function onTilt(e: DeviceOrientationEvent) {
    // A computer sends one of these with nothing in it.
    if (e.gamma === null || e.beta === null) return;
    heard.current = true;
    if (!fingers.current) tilt.current = tiltFrom(e.gamma, e.beta);
  }
  const listener = useRef(onTilt);

  function stop() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    if (timer.current !== null) clearTimeout(timer.current);
    frame.current = null;
    timer.current = null;
  }

  function end(reason: string) {
    if (startedAt.current === null) return;
    const lasted = nowMs() - startedAt.current;
    startedAt.current = null;
    stop();
    setElapsed(lasted);
    setGoes((g) => [...g, lasted]);
    setWhy(reason);
    setPhase("ready");
  }

  function run() {
    startedAt.current = nowMs();
    let last = startedAt.current;
    let at = MARKER_AT_REST;
    setPhase("running");
    const tick = () => {
      if (startedAt.current === null) return;
      const now = nowMs();
      const since = now - startedAt.current;
      at = stepMarker(at, tilt.current, push(since), now - last);
      last = now;
      setMarker(at);
      setElapsed(since);
      if (!insideRing(at)) {
        end("It went over the edge.");
        return;
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }

  async function go() {
    setWhy(null);
    setMarker(MARKER_AT_REST);
    setElapsed(0);
    setPhase("levelling");
    tilt.current = { x: 0, y: 0 };
    if (!heard.current && !fingers.current) {
      // Some phones ask the player first, and only from a tap.
      const sensor = (typeof DeviceOrientationEvent === "undefined" ? undefined : DeviceOrientationEvent) as
        | AsksFirst
        | undefined;
      try {
        await sensor?.requestPermission?.();
      } catch {
        // Turned down, so nothing will be heard and the finger takes over.
      }
      window.addEventListener("deviceorientation", listener.current);
    }
    timer.current = setTimeout(
      () => {
        if (!heard.current) {
          fingers.current = true;
          setByFinger(true);
        }
        timer.current = setTimeout(run, LEVEL_MS);
      },
      heard.current || fingers.current ? 0 : LISTEN_MS,
    );
  }

  function press(e: PointerEvent<HTMLDivElement>) {
    if (!fingers.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    const share = (at: number, from: number, size: number) =>
      Math.max(-1, Math.min(1, ((at - from) / size) * 2 - 1));
    tilt.current = { x: share(e.clientX, box.left, box.width), y: share(e.clientY, box.top, box.height) };
  }

  function letGo() {
    if (fingers.current) tilt.current = { x: 0, y: 0 };
  }

  // Cleanup only. Nothing sets state in the effect body.
  useEffect(() => {
    const onMove = listener.current;
    return () => {
      stop();
      window.removeEventListener("deviceorientation", onMove);
    };
  }, []);

  useEffect(() => {
    function away() {
      if (document.visibilityState === "hidden") end("You left the app.");
    }
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  });

  const best = Math.max(0, ...goes);
  const busy = phase !== "ready";

  return (
    <div>
      <div
        onPointerDown={press}
        onPointerMove={(e) => (e.buttons > 0 || e.pointerType === "touch") && press(e)}
        onPointerUp={letGo}
        onPointerCancel={letGo}
        className={`relative mx-auto aspect-square w-full max-w-72 rounded-full border-4 select-none ${
          busy ? "touch-none border-gold" : "border-edge"
        } bg-night-2`}
      >
        <span className="absolute top-1/2 left-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-mute" />
        <span
          className="absolute h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fire shadow-[0_0_20px_var(--color-fire)]"
          style={{ left: `${50 + marker.x * 44}%`, top: `${50 + marker.y * 44}%` }}
        />
      </div>

      <p className="mt-4 text-center font-display text-5xl text-sand tabular-nums">{(elapsed / 1000).toFixed(1)}</p>
      <p className={`mt-1 min-h-5 text-center text-sm ${why ? "text-fire" : "text-mute"}`}>
        {phase === "levelling"
          ? byFinger
            ? "Get your finger ready."
            : "Get it level."
          : phase === "running"
            ? byFinger
              ? "Press on the side you want to push it towards."
              : "Keep it in the ring."
            : (why ?? "Hold the phone flat, then start.")}
      </p>
      {byFinger && !busy ? (
        <p className="mt-2 text-center text-sm text-mute">
          This phone will not say which way it is tipped, so press on the ring to push the marker instead.
        </p>
      ) : null}

      {!busy ? (
        <>
          <button
            type="button"
            onClick={() => void go()}
            className={`mt-5 w-full rounded-full py-3 font-semibold ${
              best > 0 ? "border border-gold text-gold" : "bg-fire text-night"
            }`}
          >
            {best > 0 ? "Go again" : "Start"}
          </button>
          {best > 0 ? (
            <button
              type="button"
              onClick={() => onDone({ score: best, partial: best < REAL_GO_MS })}
              className="mt-3 w-full rounded-full bg-fire py-4 font-semibold text-night"
            >
              Send in {(best / 1000).toFixed(1)} seconds
            </button>
          ) : null}
        </>
      ) : null}
      {goes.length > 1 && !busy ? (
        <p className="mt-3 text-center text-sm text-mute">Your best of {goes.length} goes.</p>
      ) : null}
    </div>
  );
}
