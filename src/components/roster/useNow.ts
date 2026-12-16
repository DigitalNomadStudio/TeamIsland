"use client";

/**
 * The time, ticking once a second, for anything that counts down.
 *
 * One timer for the whole page however many clocks are on it. The clock is read
 * when the timer fires and never during render, so the page still prerenders:
 * until the phone takes over, the answer is 0, which means "not known yet".
 */
import { useSyncExternalStore } from "react";

let now = 0;
let timer: number | undefined;
const listeners = new Set<() => void>();

function tick() {
  now = Date.now();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (timer === undefined) {
    now = Date.now();
    timer = window.setInterval(tick, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}

export function useNow(): number {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => 0,
  );
}
