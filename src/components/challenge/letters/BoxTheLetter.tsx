"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";

/** How much of the window the square takes up. The rest shows dimmed, so you can see where you are. */
const FRAME = 0.6;
const CLOSEST = 12;
const TILE = 240;

type Point = { x: number; y: number };
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/**
 * One photo, and a square to line up with a letter in it. The square stays put and the photo
 * moves under it: drag with a finger, pinch or use the slider to zoom. What's in the square is cut out.
 */
export function BoxTheLetter({ src, letter, onDone, onRetake }: { src: string; letter: string; onDone: (tile: string) => void; onRetake: () => void }) {
  const img = useRef<HTMLImageElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState({ zoom: 1, x: 0.5, y: 0.5 });
  // The photo, the slider and the button only just fit a small phone, so the heading makes way.
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
  }, []);
  const fingers = useRef(new Map<number, Point>());

  /** The photo's width and height, counted in windows. */
  const across = (zoom: number) => {
    const least = size ? Math.min(size.w, size.h) : 1;
    return { w: ((size?.w ?? 1) / least) * zoom, h: ((size?.h ?? 1) / least) * zoom };
  };

  /** Never lets the square slide off the edge of the photo. */
  function look(zoom: number, x: number, y: number) {
    const z = clamp(zoom, 1, CLOSEST);
    const { w, h } = across(z);
    setView({ zoom: z, x: clamp(x, FRAME / 2 / w, 1 - FRAME / 2 / w), y: clamp(y, FRAME / 2 / h, 1 - FRAME / 2 / h) });
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const before = fingers.current.get(e.pointerId);
    if (!before) return;
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    const now = { x: e.clientX, y: e.clientY };
    fingers.current.set(e.pointerId, now);
    const wide = e.currentTarget.clientWidth;
    const { w, h } = across(view.zoom);
    // With two fingers down each one moves the photo half as much, so the middle of them leads.
    const share = other ? 0.5 : 1;
    const x = view.x - ((now.x - before.x) * share) / (wide * w);
    const y = view.y - ((now.y - before.y) * share) / (wide * h);
    const apart = (p: Point) => (other ? Math.max(20, Math.hypot(p.x - other.x, p.y - other.y)) : 1);
    look(view.zoom * (apart(now) / apart(before)), x, y);
  }

  const up = (e: PointerEvent<HTMLDivElement>) => void fingers.current.delete(e.pointerId);

  function cut() {
    if (!img.current || !size) return;
    const side = (Math.min(size.w, size.h) * FRAME) / view.zoom;
    const canvas = document.createElement("canvas");
    canvas.width = TILE;
    canvas.height = TILE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img.current, view.x * size.w - side / 2, view.y * size.h - side / 2, side, side, 0, 0, TILE, TILE);
    onDone(canvas.toDataURL("image/jpeg", 0.85));
  }

  const { w, h } = across(view.zoom);
  return (
    <div ref={top}>
      <p role="status" className="mb-3 text-center text-lg font-semibold text-sand">
        Put the square around your {letter}
      </p>
      <div
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        className="relative aspect-square w-full cursor-grab touch-none overflow-hidden rounded-2xl border border-edge bg-night-2 select-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={img}
          src={src}
          alt="Your photo of the sign"
          draggable={false}
          onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="absolute max-w-none"
          style={{ width: `${w * 100}%`, height: `${h * 100}%`, left: `${50 - view.x * w * 100}%`, top: `${50 - view.y * h * 100}%` }}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute border-4 border-gold shadow-[0_0_0_999px_rgba(18,15,11,0.55)]"
          style={{ inset: `${((1 - FRAME) / 2) * 100}%` }}
        />
      </div>
      <label className="mt-4 flex items-center gap-3 text-sm text-txt">
        Zoom
        <input
          type="range"
          min={0}
          max={100}
          value={(Math.log(view.zoom) / Math.log(CLOSEST)) * 100}
          onChange={(e) => look(CLOSEST ** (Number(e.target.value) / 100), view.x, view.y)}
          className="h-11 flex-1 accent-gold"
        />
      </label>
      <button type="button" onClick={cut} disabled={!size} className="mt-2 w-full rounded-full bg-fire py-4 font-semibold text-night">
        That&apos;s my {letter}
      </button>
      <button type="button" onClick={onRetake} className="mt-3 w-full rounded-full border border-edge py-3 text-txt">
        Take it again
      </button>
    </div>
  );
}
