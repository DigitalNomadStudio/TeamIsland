"use client";

/**
 * Finn's voice: plays a beat's lines one after another, one recording per
 * line, and says which line is being spoken so the screen can follow along.
 *
 * Started only from a tap, never on its own: a browser will not play sound
 * nobody asked for, and a phone that suddenly talks in an office is how the
 * app gets deleted.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { lineAudioSrc } from "@/modules/guide";
import { claimVoice } from "@/components/audio/oneVoice";

export function useFinnVoice() {
  /** The line being spoken, by its place in the beat, or null when quiet. */
  const [speaking, setSpeaking] = useState<number | null>(null);
  // Each run of lines gets a number. A newer run, a stop or another voice
  // makes the old run's callbacks stale, and stale callbacks do nothing.
  const run = useRef(0);
  const audio = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => {
    run.current += 1;
    audio.current?.pause();
    audio.current = null;
    setSpeaking(null);
  }, []);

  const say = useCallback((lines: string[]) => {
    run.current += 1;
    const id = run.current;
    audio.current?.pause();

    const play = (i: number) => {
      if (id !== run.current) return;
      if (i >= lines.length) {
        audio.current = null;
        setSpeaking(null);
        return;
      }
      const a = new Audio(lineAudioSrc(lines[i]));
      audio.current = a;
      a.onended = () => play(i + 1);
      // A line with no recording is skipped, not a dead stop.
      a.onerror = () => play(i + 1);
      // Paused by something else, such as a host's intro claiming the voice.
      a.onpause = () => {
        if (a.ended || id !== run.current) return;
        run.current += 1;
        setSpeaking(null);
      };
      claimVoice(a);
      setSpeaking(i);
      a.play().catch(() => {
        if (id === run.current) setSpeaking(null);
      });
    };
    play(0);
  }, []);

  // Leaving the screen stops Finn mid-sentence rather than letting him run on.
  useEffect(() => {
    const r = run;
    const a = audio;
    return () => {
      r.current += 1;
      a.current?.pause();
    };
  }, []);

  return { speaking, say, stop };
}
