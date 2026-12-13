"use client";

import { useEffect, useState } from "react";

/**
 * Plays a host's recorded intro at setup, so an organiser can hear who they are
 * picking. The same take every time: a tap starts it again from the top, and
 * starting one host stops the other so the two never talk over each other.
 */

/** One player per recording, made on the first tap and kept for the next. */
const players = new Map<string, HTMLAudioElement>();

/** The intro playing right now, whichever host it belongs to. */
let current: HTMLAudioElement | null = null;

export function HostIntroButton({ name, src }: { name: string; src: string }) {
  const [playing, setPlaying] = useState(false);

  // Leaving the setup screen stops the intro rather than letting it run on.
  useEffect(() => () => players.get(src)?.pause(), [src]);

  function play() {
    let audio = players.get(src);
    if (!audio) {
      audio = new Audio(src);
      players.set(src, audio);
    }
    audio.onplay = () => setPlaying(true);
    audio.onpause = () => setPlaying(false);
    audio.onended = () => setPlaying(false);
    if (current && current !== audio) current.pause();
    current = audio;
    audio.currentTime = 0;
    audio.play().catch(() => setPlaying(false));
  }

  return (
    <button
      type="button"
      onClick={play}
      aria-label={`Hear ${name} introduce themselves`}
      className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide transition ${
        playing ? "border-gold text-gold" : "border-edge text-mute hover:border-mute hover:text-sand"
      }`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        {playing && <path d="M18.5 5.5a9 9 0 0 1 0 13" />}
      </svg>
      {playing ? "Playing" : "Listen"}
    </button>
  );
}
