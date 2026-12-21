"use client";

import { useRef, useState, type PointerEvent } from "react";
import { SurfaceDone } from "./SurfaceDone";

/**
 * Read the Room. Drag by the handle, or use the arrows: the arrows are there for
 * anybody who cannot drag, and they are quicker for a move of one.
 */
export function ReadTheRoom({
  question,
  start,
  nameOf,
  me,
  after = "The group's order comes out at the deadline, once everybody has put theirs in.",
  onDone,
}: {
  question: string;
  start: string[];
  nameOf: (playerId: string) => string;
  me: string;
  /** What happens next, under "Locked in". */
  after?: string;
  onDone: (order: string[]) => void;
}) {
  const [order, setOrder] = useState(start);
  const [dragging, setDragging] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const rows = useRef<HTMLOListElement | null>(null);

  function move(id: string, to: number) {
    setOrder((now) => {
      const from = now.indexOf(id);
      const at = Math.max(0, Math.min(now.length - 1, to));
      if (from === at) return now;
      const next = now.filter((x) => x !== id);
      next.splice(at, 0, id);
      return next;
    });
  }

  function grab(e: PointerEvent, id: string) {
    // The list holds the pointer, because the row under it is about to move.
    rows.current?.setPointerCapture(e.pointerId);
    setDragging(id);
  }

  function drag(e: PointerEvent) {
    if (!dragging || !rows.current) return;
    const box = rows.current.getBoundingClientRect();
    move(dragging, Math.floor(((e.clientY - box.top) / box.height) * order.length));
  }

  if (locked) {
    return (
      <SurfaceDone heading="Locked in" tone="gold" onSubmit={() => onDone(order)}>
        {after}
      </SurfaceDone>
    );
  }

  return (
    <div>
      <p className="text-2xl leading-snug text-sand">{question}</p>
      <p className="mt-2 text-sm text-mute">Most likely at the top. Not what you think: what the whole group will say.</p>
      <ol
        ref={rows}
        onPointerMove={drag}
        onPointerUp={() => setDragging(null)}
        onPointerCancel={() => setDragging(null)}
        className="mt-4 select-none"
      >
        {order.map((id, i) => (
          <li key={id} className="py-1">
            <div
              className={`flex h-14 items-center gap-2 rounded-xl border pr-2 ${
                dragging === id ? "border-gold bg-gold/15" : "border-edge bg-night-2"
              }`}
            >
              <span
                onPointerDown={(e) => grab(e, id)}
                className="flex h-full w-12 shrink-0 cursor-grab touch-none items-center justify-center text-xl text-mute"
                aria-hidden
              >
                ⠿
              </span>
              <span className="w-5 text-sm text-mute tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-txt">{id === me ? "You" : nameOf(id)}</span>
              <button
                type="button"
                disabled={i === 0}
                onClick={() => move(id, i - 1)}
                aria-label={`Move ${id === me ? "yourself" : nameOf(id)} up`}
                className="h-11 w-10 text-lg text-txt disabled:opacity-25"
              >
                ↑
              </button>
              <button
                type="button"
                disabled={i === order.length - 1}
                onClick={() => move(id, i + 1)}
                aria-label={`Move ${id === me ? "yourself" : nameOf(id)} down`}
                className="h-11 w-10 text-lg text-txt disabled:opacity-25"
              >
                ↓
              </button>
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => setLocked(true)}
        className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night"
      >
        Lock it in
      </button>
    </div>
  );
}
