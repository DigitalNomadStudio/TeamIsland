"use client";

import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import type { IdolAtCouncil } from "@/lib/firebase/idols-server";
import { myIdolAtCouncil, playIdol } from "@/app/season/[id]/idol/actions";

/** Only somebody holding a hidden idol sees this. Everybody else's council looks the same as ever. */
export function IdolPlay({ user, seasonId, councilId }: { user: User; seasonId: string; councilId: string }) {
  const [idol, setIdol] = useState<IdolAtCouncil | null>(null);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let stopped = false;
    void (async () => {
      const got = await myIdolAtCouncil(await user.getIdToken(), seasonId, councilId).catch(() => null);
      if (!stopped) setIdol(got);
    })();
    return () => {
      stopped = true;
    };
  }, [user, seasonId, councilId]);

  if (!idol || (!idol.played && idol.held === 0)) return null;
  if (idol.played) {
    return (
      <p className="mt-6 rounded-2xl border border-gold bg-gold/10 p-5 text-txt">
        Your idol is played. Votes against you tonight won&apos;t count. Everybody finds out when voting closes.
      </p>
    );
  }

  async function play() {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await playIdol(await user.getIdToken(), seasonId, councilId);
      if (answer.ok) setIdol({ held: (idol?.held ?? 1) - 1, played: true });
      else setProblem(answer.message ?? "That did not go through.");
    } catch {
      setProblem("No signal. It has not been played; try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-gold bg-gold/10 p-5">
      <h2 className="text-2xl text-gold">Your hidden idol</h2>
      <p className="mt-1 text-txt">
        Only you can see this. Play it tonight and no vote against you counts. It works once, and you can&apos;t take it back.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => (sure ? void play() : setSure(true))}
        className="mt-4 w-full rounded-full bg-gold py-3 font-semibold text-night disabled:opacity-50"
      >
        {sure ? "Yes, play it tonight" : "Play my idol"}
      </button>
      {sure ? (
        <button type="button" onClick={() => setSure(false)} className="mt-2 w-full rounded-full border border-edge py-3 text-txt">
          Keep it
        </button>
      ) : null}
      {problem ? <p className="mt-3 text-sm text-fire">{problem}</p> : null}
    </section>
  );
}
