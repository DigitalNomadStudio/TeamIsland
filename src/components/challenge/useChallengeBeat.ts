"use client";

import { useEffect } from "react";
import type { User } from "firebase/auth";
import type { ChallengeBeat } from "@/lib/firebase/challenges-server";

/** Often enough that nobody is left looking at a finished challenge. */
const EVERY_MS = 4_000;

/**
 * Keeps an open challenge screen up to date: when somebody else has their go, and above
 * all when it closes, every phone loads again and lands on the results by itself.
 */
export function useChallengeBeat(args: {
  user: User | null;
  seasonId: string;
  instanceId: string;
  /** Only while it is still open. The results stay put. */
  on: boolean;
  /** Somebody in the middle of a go only needs to hear that it has closed. */
  playing: boolean;
  /** What is on screen now. */
  shownIn: number;
  /** Still showing part one of a challenge in two parts. */
  inPartOne: boolean;
  reload: () => Promise<void>;
}) {
  const { user, seasonId, instanceId, on, playing, shownIn, inPartOne, reload } = args;
  useEffect(() => {
    if (!user || !on) return;
    let stopped = false;
    let timer: number | undefined;
    const run = async () => {
      if (document.visibilityState === "visible") {
        try {
          const answer = await fetch(`/api/season/${seasonId}/challenge/${instanceId}`, {
            headers: { authorization: `Bearer ${await user.getIdToken()}` },
            cache: "no-store",
          });
          const beat = answer.ok ? ((await answer.json()) as ChallengeBeat | null) : null;
          if (!stopped && beat && (beat.closed || (inPartOne && beat.partTwo) || (!playing && beat.in !== shownIn))) await reload();
        } catch {
          // No signal for a moment. The next one tries again.
        }
      }
      if (!stopped) timer = window.setTimeout(run, EVERY_MS);
    };
    timer = window.setTimeout(run, EVERY_MS);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [user, seasonId, instanceId, on, playing, shownIn, inPartOne, reload]);
}
