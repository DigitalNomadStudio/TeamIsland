"use client";

import { useSyncExternalStore } from "react";
import type { Mark, Marks } from "./ten";

/** Marks stay on the phone that made them. Nothing is sent anywhere until Les copies them. */
const KEY = "teamisland-challenge-marks";
const NONE: Marks = {};
const listeners = new Set<() => void>();
let held: Marks | null = null;

function read(): Marks {
  if (held) return held;
  try {
    held = (JSON.parse(localStorage.getItem(KEY) ?? "{}") as Marks | null) ?? {};
  } catch {
    held = {};
  }
  return held;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useMarks(): Marks {
  return useSyncExternalStore(subscribe, read, () => NONE);
}

export function saveMark(id: string, change: Mark) {
  const marks = read();
  held = { ...marks, [id]: { ...marks[id], ...change } };
  try {
    localStorage.setItem(KEY, JSON.stringify(held));
  } catch {
    // A phone that won't store it still keeps the marks until the page is closed.
  }
  listeners.forEach((l) => l());
}
