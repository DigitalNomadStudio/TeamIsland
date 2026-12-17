"use client";

import { useEffect, useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";

/**
 * A clock that counts down from a tap. `leftMs` is null until it starts and 0 when it
 * has run out. Worked out from when it started, so a phone that dozes off catches up.
 */
export function useCountdown(length: number, onEnd?: () => void) {
  const startedAt = useRef<number | null>(null);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  const [leftMs, setLeftMs] = useState<number | null>(null);

  function stop() {
    if (ticker.current !== null) clearInterval(ticker.current);
    ticker.current = null;
  }

  // Cleanup only. Nothing sets state in the effect body.
  useEffect(() => stop, []);

  function start() {
    if (startedAt.current !== null) return;
    const from = nowMs();
    startedAt.current = from;
    setLeftMs(length);
    ticker.current = setInterval(() => {
      const left = Math.max(0, length - (nowMs() - from));
      setLeftMs(left);
      if (left > 0) return;
      stop();
      onEnd?.();
    }, 250);
  }

  /** How long it has been going. For a handler, not for drawing. */
  function spentMs(): number {
    return startedAt.current === null ? 0 : nowMs() - startedAt.current;
  }

  return { leftMs, start, stop, spentMs };
}

/** Minutes and seconds, rounded up so it reads 10:00 at the start. */
export function clock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
