"use client";

import { useEffect, useRef, useState } from "react";
import { HUNT_MS, type HuntColour } from "@/modules/challenge-engine";
import { nowMs } from "@/modules/game-core";
import type { SurfaceResult } from "../ChallengePlay";
import { CameraPractice } from "./CameraPractice";
import { CameraView, takePicture, useCamera, type PhotoStamp } from "./camera";
import { SurfaceDone } from "./SurfaceDone";

/**
 * A question, a colour and the camera.
 *
 * **There is no gallery picker here, and there is not one hidden either.** The
 * proof rules say in-app camera only, and the way that rule is kept is by the
 * button not existing: a player cannot send in a photo they took last Tuesday
 * because there is nowhere to choose one from. Everything below starts at a
 * live camera or it does not start.
 *
 * The stamp is burnt into the picture on the canvas rather than stored beside
 * it, and it is shown on screen as the shot is taken, so the player can see it
 * is honest — and so a screenshot of somebody else's entry carries their name.
 *
 * The colour is not shown until the player asks for it, and asking starts the clock. It
 * is printed on the picture too, so whoever judges a dispute knows what was asked for.
 */
export function PhotoBrief({
  colour,
  example,
  twist,
  stamp,
  onDone,
}: {
  colour: HuntColour;
  /** What would do, in a colour that is never dealt. Fits the twist. */
  example: string;
  twist?: string;
  stamp: PhotoStamp;
  onDone: (result: SurfaceResult) => void;
}) {
  const { videoRef, live, error, start, stop } = useCamera();
  /** They have tried the camera, or said they don't need to. */
  const [practised, setPractised] = useState(false);
  const [shot, setShot] = useState<string | null>(null);
  /** A smaller copy of the stamped picture, which is what is sent in and what the bunker shows. */
  const [proof, setProof] = useState<string | null>(null);
  const startedAt = useRef<number | null>(null);
  const [takenAfterMs, setTakenAfterMs] = useState(0);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  /** Time left to take the photo. Null until the colour is shown. */
  const [leftMs, setLeftMs] = useState<number | null>(null);

  function stopClock() {
    if (ticker.current !== null) clearInterval(ticker.current);
    ticker.current = null;
  }

  // Cleanup only. Nothing sets state in the effect body.
  useEffect(() => stopClock, []);

  /** The colour and the clock arrive together, so nobody gets a head start. */
  function reveal() {
    if (startedAt.current !== null) return;
    const from = nowMs();
    startedAt.current = from;
    setLeftMs(HUNT_MS);
    ticker.current = setInterval(() => {
      const left = Math.max(0, HUNT_MS - (nowMs() - from));
      setLeftMs(left);
      if (left > 0) return;
      stopClock();
      stop();
    }, 250);
  }

  function shoot() {
    const canvas = takePicture(videoRef.current, { label: colour.name, stamp, note: twist });
    if (!canvas) return;

    // Taking it is what has to beat the clock, not sending it.
    setTakenAfterMs(startedAt.current === null ? 0 : nowMs() - startedAt.current);
    setShot(canvas.toDataURL("image/jpeg", 0.85));
    setProof(smallCopy(canvas));
    stop();
  }

  function retake() {
    setShot(null);
    void start();
  }

  if (shot) {
    return (
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={shot}
          alt="Your entry, with the stamp on it"
          className="w-full rounded-2xl border border-edge"
        />

        <div className="mt-5">
          <SurfaceDone
            heading="Happy with it?"
            tone="gold"
            onSubmit={() =>
              onDone({ score: takenAfterMs, secondary: 0, photo: proof ?? undefined })
            }
          >
            You took it in {clock(takenAfterMs)}. The other players decide if it fits.
          </SurfaceDone>
        </div>

        {leftMs ? (
          <button
            type="button"
            onClick={retake}
            className="mt-3 w-full rounded-full border border-edge py-3 text-txt"
          >
            Take it again, {clock(leftMs)} left
          </button>
        ) : null}
      </div>
    );
  }

  if (!practised) {
    return (
      <CameraPractice
        stamp={stamp}
        onReady={() => {
          setPractised(true);
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  if (leftMs === null) {
    return (
      <div>
        <div className="rounded-2xl border border-edge bg-night-2 p-5 text-txt">
          {twist ? <p className="font-display text-2xl text-sand">{twist}</p> : null}
          <p className="mt-2">Next you get a colour. Find something that answers the question and is that colour.</p>
          <p className="mt-2">{example}</p>
          <p className="mt-2 text-gold">Your ten minutes start the moment you see the colour.</p>
        </div>
        <button
          type="button"
          onClick={reveal}
          className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night"
        >
          Show me the colour
        </button>
      </div>
    );
  }

  if (leftMs === 0) {
    return (
      <div role="status" className="rounded-2xl border border-fire/50 bg-fire/10 p-5 text-center">
        <p className="font-display text-3xl text-sand">Time&apos;s up</p>
        <p className="mt-2 text-txt">No photo in ten minutes, so there is nothing to send in.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center gap-4 rounded-2xl border border-edge bg-night-2 p-4">
        <span
          aria-hidden
          className="h-14 w-14 shrink-0 rounded-xl border border-edge"
          style={{ backgroundColor: colour.swatch }}
        />
        <div>
          <p className="font-display text-3xl text-sand capitalize">{colour.name}</p>
          <p className="text-sm text-txt">{twist ?? "Find something this colour"}</p>
        </div>
        <p className="ml-auto font-display text-3xl text-gold tabular-nums">{clock(leftMs)}</p>
      </div>

      <CameraView videoRef={videoRef} live={live} stamp={stamp} note={twist}>
        <span className="h-14 w-14 rounded-full border-2 border-mute" />
        <p className="text-mute">{error ?? "Find it first, then open the camera."}</p>
      </CameraView>

      <button
        type="button"
        onClick={live ? shoot : () => void start()}
        className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night"
      >
        {live ? "Take it" : error ? "Try the camera again" : "Open the camera"}
      </button>

      <p className="mt-4 text-center text-sm text-mute">
        The stamp goes on as you shoot it, so you can see what the island sees.
      </p>
    </div>
  );
}

/** Minutes and seconds left, rounded up so it reads 10:00 at the start. */
function clock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** The stamped picture scaled down to send: small enough to keep beside the entry, big enough to judge. */
function smallCopy(source: HTMLCanvasElement): string | null {
  const width = Math.min(640, source.width);
  const height = Math.round((source.height * width) / source.width);
  const small = document.createElement("canvas");
  small.width = width;
  small.height = height;
  const ctx = small.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, width, height);
  return small.toDataURL("image/jpeg", 0.7);
}
