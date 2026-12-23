"use client";

import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import type { CampView } from "@/modules/camp";
import { watchCouncils } from "@/lib/firebase/councils";
import { watchSeason } from "@/lib/firebase/seasons";
import { useNow } from "@/components/roster/useNow";

/** The slow beat, for what nothing else announces, such as somebody else having their go. */
const EVERY_MS = 15_000;

/**
 * Keeps Camp up to date by itself. It asks again the moment the season or a council
 * moves, the moment something it is counting down to arrives, and every so often.
 */
export function useCamp(user: User | null, seasonId: string) {
  const [view, setView] = useState<CampView | null>(null);
  const [refused, setRefused] = useState(false);
  const [offline, setOffline] = useState(false);
  const [seasonAt, setSeasonAt] = useState("");
  const [councilAt, setCouncilAt] = useState("");
  const now = useNow();

  useEffect(() => {
    if (!user) return;
    return watchSeason(seasonId, (s) => setSeasonAt(s?.updatedAt ?? ""), () => undefined);
  }, [user, seasonId]);
  useEffect(() => {
    if (!user) return;
    return watchCouncils(
      seasonId,
      (all) => setCouncilAt(all.map((c) => `${c.council.id}${c.council.status}${c.council.revoteRound}${!!c.reveal}`).join()),
      () => undefined,
    );
  }, [user, seasonId]);

  const times = view ? [...view.cards.map((c) => c.until?.at), ...view.next.map((n) => n.at)] : [];
  const arrived = times.filter((at) => at && now > 0 && Date.parse(at) <= now).length;

  useEffect(() => {
    if (!user) return;
    let stopped = false;
    let timer: number | undefined;
    const run = async () => {
      if (document.visibilityState === "visible") {
        try {
          const answer = await fetch(`/api/season/${seasonId}/camp`, {
            headers: { authorization: `Bearer ${await user.getIdToken()}` },
            cache: "no-store",
          });
          if (!answer.ok) throw new Error(`Camp said ${answer.status}.`);
          const got = (await answer.json()) as CampView | null;
          if (stopped) return;
          setOffline(false);
          setRefused(got === null);
          if (got) setView(got);
        } catch {
          // No signal for a moment. What is on screen stays, and the next one tries again.
          if (!stopped) setOffline(true);
        }
      }
      if (!stopped) timer = window.setTimeout(run, EVERY_MS);
    };
    const back = () => {
      if (document.visibilityState !== "visible") return;
      window.clearTimeout(timer);
      void run();
    };
    void run();
    document.addEventListener("visibilitychange", back);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [user, seasonId, seasonAt, councilAt, arrived]);

  return { view, refused, offline, now };
}
