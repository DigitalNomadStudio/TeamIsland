"use client";

import { useEffect, useRef, useState } from "react";
import { nowMs } from "@/modules/game-core";
import { FALSE_START_MS } from "@/modules/challenge-engine";
import type { SurfaceResult } from "../ChallengePlay";
import { SurfaceDone } from "./SurfaceDone";

const seconds = (ms: number) => (ms / 1000).toFixed(2);

/**
 * Beat the Light. Five rounds, and the slowest one is the score.
 *
 * A false start costs the round: it counts as two seconds. Under the twist it
 * goes to the back of the queue instead, and comes round again with its own wait.
 */
export function BeatTheLight({
  waits,
  requeue,
  onDone,
}: {
  waits: number[];
  requeue: boolean;
  onDone: (result: SurfaceResult) => void;
}) {
  const [queue, setQueue] = useState(waits);
  const [times, setTimes] = useState<number[]>([]);
  const [stage, setStage] = useState<"ready" | "waiting" | "lit">("ready");
  const [word, setWord] = useState<string | null>(null);
  const litAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup only. Nothing sets state in the effect body.
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  function tap() {
    if (stage === "ready") {
      setWord(null);
      setStage("waiting");
      timer.current = setTimeout(() => {
        litAt.current = nowMs();
        setStage("lit");
      }, queue[0]);
      return;
    }
    if (stage === "waiting") {
      if (timer.current !== null) clearTimeout(timer.current);
      setStage("ready");
      if (requeue) {
        setQueue([...queue.slice(1), queue[0]]);
        setWord("Too early. That round goes to the back.");
      } else {
        setQueue(queue.slice(1));
        setTimes([...times, FALSE_START_MS]);
        setWord(`Too early. That round counts as ${FALSE_START_MS / 1000} seconds.`);
      }
      return;
    }
    const took = nowMs() - litAt.current;
    setTimes([...times, took]);
    setQueue(queue.slice(1));
    setWord(`${seconds(took)} seconds`);
    setStage("ready");
  }

  if (queue.length === 0) {
    const slowest = Math.max(...times);
    return (
      <SurfaceDone
        heading={`${seconds(slowest)} seconds`}
        tone={slowest < 500 ? "gold" : "fire"}
        onSubmit={() => onDone({ score: slowest, secondary: times.reduce((a, b) => a + b, 0) })}
      >
        Your slowest of {times.length}. Your quickest was {seconds(Math.min(...times))}.
      </SurfaceDone>
    );
  }

  return (
    <div>
      <p className="text-sm text-mute">
        Round {times.length + 1} of {waits.length}
      </p>
      <button
        type="button"
        onPointerDown={tap}
        onClick={(e) => {
          // A keyboard press has no pointer behind it.
          if (e.detail === 0) tap();
        }}
        className={`mt-4 flex h-72 w-full touch-none flex-col items-center justify-center rounded-3xl border-2 px-6 select-none ${
          stage === "lit" ? "border-gold bg-gold text-night" : "border-edge bg-night-2 text-sand"
        }`}
      >
        <span className="font-display text-4xl">
          {stage === "lit" ? "Now!" : stage === "waiting" ? "Wait for it" : "Tap when ready"}
        </span>
        <span role="status" className="mt-3 h-6 text-sm">
          {word}
        </span>
      </button>
    </div>
  );
}
