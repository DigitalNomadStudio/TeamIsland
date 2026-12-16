"use client";

import { useEffect, useRef, useState } from "react";
import { HUNT_MS, type HuntColour } from "@/modules/challenge-engine";
import { nowMs } from "@/modules/game-core";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

/**
 * The camera, and the whole media pipeline in one small challenge.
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
  checklist,
  twist,
  stamp,
  onDone,
}: {
  colour: HuntColour;
  /** What would do, in a colour that is never dealt. Fits the twist. */
  example: string;
  checklist: string[];
  twist?: string;
  /** What gets burnt into the picture. Passed in so there is one source of it. */
  stamp: { date: string; time: string; playerName: string };
  onDone: (result: SurfaceResult) => void;
}) {
  const [live, setLive] = useState(false);
  const [shot, setShot] = useState<string | null>(null);
  const [ticked, setTicked] = useState<boolean[]>(() => checklist.map(() => false));
  const [error, setError] = useState<string | null>(null);
  /** A smaller copy of the stamped picture, which is what is sent in and what the bunker shows. */
  const [proof, setProof] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAt = useRef<number | null>(null);
  const takenAfterMs = useRef(0);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  /** Time left to take the photo. Null until the colour is shown. */
  const [leftMs, setLeftMs] = useState<number | null>(null);

  function stopStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  function stopClock() {
    if (ticker.current !== null) clearInterval(ticker.current);
    ticker.current = null;
  }

  // Cleanup only. Nothing sets state in the effect body.
  useEffect(
    () => () => {
      stopStream();
      stopClock();
    },
    [],
  );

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
      stopStream();
      setLive(false);
    }, 250);
  }

  async function start() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser will not give the app a camera. There is no way round it here.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
      setLive(true);
    } catch {
      setError(
        "The app could not open your camera. Entries have to be taken in the app, so check your camera permission and have another go.",
      );
    }
  }

  function shoot() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const w = video.videoWidth || 720;
    const h = video.videoHeight || 1280;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, w, h);

    // The stamp, burnt in. Sized off the picture so it reads the same on any phone.
    const pad = Math.round(w * 0.035);
    const line = Math.round(w * 0.042);
    const barHeight = line * (twist ? 4.4 : 3.2);
    ctx.fillStyle = "rgba(18, 15, 11, 0.78)";
    ctx.fillRect(0, h - barHeight, w, barHeight);
    ctx.fillStyle = "#ffc142";
    ctx.font = `600 ${Math.round(line * 0.62)}px system-ui, sans-serif`;
    ctx.fillText(`TEAMISLAND · ${colour.name.toUpperCase()}`, pad, h - barHeight + line * 0.9);
    ctx.fillStyle = "#f6ecd6";
    ctx.font = `${Math.round(line * 0.78)}px system-ui, sans-serif`;
    ctx.fillText(`${stamp.date}  ${stamp.time}`, pad, h - barHeight + line * 1.95);
    ctx.fillText(stamp.playerName, pad, h - barHeight + line * 2.85);
    if (twist) {
      ctx.fillStyle = "#ffc142";
      ctx.font = `${Math.round(line * 0.66)}px system-ui, sans-serif`;
      ctx.fillText(trim(twist, 46), pad, h - barHeight + line * 3.8);
    }

    // Taking it is what has to beat the clock. Ticking the list afterwards doesn't count.
    takenAfterMs.current = startedAt.current === null ? 0 : nowMs() - startedAt.current;
    setShot(canvas.toDataURL("image/jpeg", 0.85));
    setProof(smallCopy(canvas));
    stopStream();
    setLive(false);
  }

  function retake() {
    setShot(null);
    setTicked(checklist.map(() => false));
    void start();
  }

  if (shot) {
    const met = ticked.filter(Boolean).length;
    return (
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={shot}
          alt="Your entry, with the stamp on it"
          className="w-full rounded-2xl border border-edge"
        />

        <div className="mt-5 rounded-2xl border border-edge bg-night-2 p-4">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">
            What this one has to show
          </p>
          <ul className="mt-3 space-y-3">
            {checklist.map((item, i) => (
              <li key={item}>
                <label className="flex items-start gap-3 text-sm text-txt">
                  <input
                    type="checkbox"
                    checked={ticked[i]}
                    onChange={() =>
                      setTicked(ticked.map((t, j) => (j === i ? !t : t)))
                    }
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-leaf)]"
                  />
                  <span>{item}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-mute">
            Only tick what is really there. The other players can dispute it.
          </p>
        </div>

        <SurfaceDone
          heading={`${met} of ${checklist.length}`}
          tone={met === checklist.length ? "leaf" : "fire"}
          onSubmit={() =>
            onDone({
              score: met,
              secondary: takenAfterMs.current,
              partial: met < checklist.length,
              photo: proof ?? undefined,
            })
          }
        >
          Stamped and ready. The stamp is what counts, not when it finishes uploading.
        </SurfaceDone>

        {leftMs ? (
          <button
            type="button"
            onClick={retake}
            className="mt-3 w-full rounded-full border border-edge py-3 text-sm text-mute"
          >
            Take it again, {clock(leftMs)} left
          </button>
        ) : null}
      </div>
    );
  }

  if (leftMs === null) {
    return (
      <div>
        <div className="rounded-2xl border border-edge bg-night-2 p-5 text-txt">
          {twist ? <p className="font-display text-2xl text-sand">{twist}</p> : null}
          <p className="mt-2">It has to be a certain colour, and you are about to find out which.</p>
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

      <div className="relative overflow-hidden rounded-2xl border border-edge bg-night-2">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`aspect-[3/4] w-full object-cover ${live ? "" : "hidden"}`}
        />
        {!live ? (
          <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 p-6 text-center">
            <span className="h-14 w-14 rounded-full border-2 border-mute" />
            <p className="text-mute">
              {error ?? "Find it first, then open the camera. There is no way to send in an old photo."}
            </p>
          </div>
        ) : null}
        {live ? (
          <div className="absolute inset-x-0 bottom-0 bg-night/80 p-3">
            <p className="text-[0.6rem] tracking-[0.16em] text-gold uppercase">Teamisland</p>
            <p className="text-xs text-txt">
              {stamp.date} {stamp.time} · {stamp.playerName}
            </p>
            {twist ? <p className="text-xs text-gold">{twist}</p> : null}
          </div>
        ) : null}
      </div>

      <canvas ref={canvasRef} className="hidden" />

      <button
        type="button"
        onClick={live ? shoot : start}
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

function trim(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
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
