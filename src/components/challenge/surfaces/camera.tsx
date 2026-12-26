"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";

/** What gets burnt into a picture. Passed in so there is one source of it. */
export interface PhotoStamp {
  date: string;
  time: string;
  playerName: string;
}

const BLOCKED =
  "Your phone is keeping the camera from us. Tap the small button beside the web address, find the settings for this website, and change Camera to Allow. Then try again.";
const NONE = "We can't find a camera on this. Open this page on your phone instead.";
const BUSY = "The camera wouldn't open. Close any other app that might be using it, then try again.";

/** Away from you, or looking back at you. */
export type Facing = "environment" | "user";

/**
 * The live camera. It is opened by a tap, and let go of when the screen goes away. `sharp`
 * asks for the biggest picture the phone will give, for one that gets zoomed into afterwards.
 */
export function useCamera(first: Facing = "environment", { sharp = false }: { sharp?: boolean } = {}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const gone = useRef(false);
  /** The phone is still opening one. A second tap would leave two going. */
  const opening = useRef(false);
  /** Told to stop while it was still opening, such as a photo taken mid-swap. */
  const cancelled = useRef(false);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [facing, setFacing] = useState<Facing>(first);

  function release() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }

  // Cleanup only. Nothing sets state in the effect body. A page somebody has left can be
  // kept and shown again, so it has to know its camera went off.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      release();
      setLive(false);
    };
  }, []);

  async function start(which: Facing = facing) {
    if (opening.current) return;
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(NONE);
      return;
    }
    // A phone won't open its second camera while the first is still going.
    release();
    opening.current = true;
    cancelled.current = false;
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: which }, ...(sharp ? { width: { ideal: 2560 }, height: { ideal: 1920 } } : {}) },
        audio: false,
      });
      // They can walk away while the phone is still asking. Don't leave the camera on.
      if (gone.current || cancelled.current) {
        opened.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = opened;
      // A phone with one camera hands back the same one, so go by what opened where it says.
      const got = opened.getVideoTracks()[0]?.getSettings().facingMode;
      setFacing(got === "user" || got === "environment" ? got : which);
      const video = videoRef.current;
      if (video) {
        video.srcObject = opened;
        await video.play();
      }
      if (cancelled.current) return;
      setLive(true);
    } catch (e) {
      release();
      setLive(false);
      if (cancelled.current) return;
      const name = e instanceof DOMException ? e.name : "";
      setError(name === "NotAllowedError" ? BLOCKED : name === "NotFoundError" ? NONE : BUSY);
    } finally {
      opening.current = false;
    }
  }

  function stop() {
    cancelled.current = true;
    release();
    setLive(false);
  }

  /** The other camera: the front one for your own face, the back one for everything else. */
  const flip = () => start(facing === "user" ? "environment" : "user");

  return { videoRef, live, error, facing, start, stop, flip };
}

/** Front camera or back. Sits in the corner of the picture, on every screen with a camera. */
export function SwapCamera({ onSwap }: { onSwap: () => void }) {
  return (
    <button
      type="button"
      onClick={onSwap}
      className="absolute top-3 right-3 flex min-h-11 items-center gap-2 rounded-full border border-edge bg-night/80 px-4 text-sm font-semibold text-sand hover:border-gold"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 11a8 8 0 0 1 14-5l2 2M20 13a8 8 0 0 1-14 5l-2-2M20 3v5h-5M4 21v-5h5" />
      </svg>
      Swap camera
    </button>
  );
}

/** What the camera sees, with the stamp over it as it will be on the picture. */
export function CameraView({
  videoRef,
  live,
  stamp,
  note,
  mirrored = false,
  onSwap,
  children,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  live: boolean;
  stamp: PhotoStamp;
  note?: string;
  /** Like a mirror while you line it up. The picture itself comes out the right way round. */
  mirrored?: boolean;
  /** Change between the front and back cameras. */
  onSwap: () => void;
  /** Shown until the camera is open. */
  children: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-edge bg-night-2">
      <video ref={videoRef} playsInline muted className={`aspect-[3/4] w-full object-cover ${live ? "" : "hidden"} ${mirrored ? "-scale-x-100" : ""}`} />
      {live ? <SwapCamera onSwap={onSwap} /> : null}
      {live ? (
        <div className="absolute inset-x-0 bottom-0 bg-night/80 p-3">
          <p className="text-[0.6rem] tracking-[0.16em] text-gold uppercase">Teamisland</p>
          <p className="text-xs text-txt">
            {stamp.date} {stamp.time} · {stamp.playerName}
          </p>
          {note ? <p className="text-xs text-gold">{note}</p> : null}
        </div>
      ) : (
        <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 p-6 text-center">{children}</div>
      )}
    </div>
  );
}

/**
 * One picture, with the stamp burnt in. Sized off the picture, so it reads the same on
 * any phone.
 */
export function takePicture(
  video: HTMLVideoElement | null,
  { label, stamp, note }: { label: string; stamp: PhotoStamp; note?: string },
): HTMLCanvasElement | null {
  if (!video) return null;
  const canvas = document.createElement("canvas");
  const w = video.videoWidth || 720;
  const h = video.videoHeight || 1280;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, w, h);

  const pad = Math.round(w * 0.035);
  const line = Math.round(w * 0.042);
  const barHeight = line * (note ? 4.4 : 3.2);
  ctx.fillStyle = "rgba(18, 15, 11, 0.78)";
  ctx.fillRect(0, h - barHeight, w, barHeight);
  ctx.fillStyle = "#ffc142";
  ctx.font = `600 ${Math.round(line * 0.62)}px system-ui, sans-serif`;
  ctx.fillText(`TEAMISLAND · ${label.toUpperCase()}`, pad, h - barHeight + line * 0.9);
  ctx.fillStyle = "#f6ecd6";
  ctx.font = `${Math.round(line * 0.78)}px system-ui, sans-serif`;
  ctx.fillText(`${stamp.date}  ${stamp.time}`, pad, h - barHeight + line * 1.95);
  ctx.fillText(stamp.playerName, pad, h - barHeight + line * 2.85);
  if (note) {
    ctx.fillStyle = "#ffc142";
    ctx.font = `${Math.round(line * 0.66)}px system-ui, sans-serif`;
    ctx.fillText(note.length <= 46 ? note : `${note.slice(0, 45)}…`, pad, h - barHeight + line * 3.8);
  }
  return canvas;
}

/** The stamped picture scaled down to send: small enough to keep beside the entry, big enough to judge. */
export function smallCopy(source: HTMLCanvasElement): string | null {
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

/** A small square out of the middle of the picture, with no stamp. For a selfie. */
export function takeSquare(video: HTMLVideoElement | null, size: number): string | null {
  if (!video?.videoWidth || !video.videoHeight) return null;
  const side = Math.min(video.videoWidth, video.videoHeight);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.8);
}
