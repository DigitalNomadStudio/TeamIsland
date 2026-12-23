"use client";

/**
 * A season's challenges, newest first: what is open, what you have done, and
 * the results of the ones that have closed. Opening the page opens anything
 * that has come due, so a season does not wait on the clock to start one.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ISLAND_TIME_ZONE } from "@/modules/game-core";
import { useUser } from "@/lib/firebase/auth";
import { listSeasonChallenges, type ChallengeListItem } from "@/app/season/[id]/challenges/actions";
import { ChatShell } from "@/components/chat/parts";
import { KindBadge, whoAgainst } from "./KindBadge";
import { kindWords } from "./kindWords";

function closes(iso: string): string {
  return new Date(iso).toLocaleString("en-AU", {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ISLAND_TIME_ZONE,
  });
}

export function SeasonChallengesScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const [items, setItems] = useState<ChallengeListItem[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const answer = await listSeasonChallenges(await user.getIdToken(), seasonId);
      setItems(answer.items);
      setProblem(answer.ok ? null : (answer.message ?? null));
    } catch {
      setProblem("No signal. Try again in a moment.");
    }
  }, [user, seasonId]);

  // Fetch on open. State is set from the server's answer, never synchronously here.
  useEffect(() => {
    let stopped = false;
    void (async () => {
      if (!stopped) await load();
    })();
    return () => {
      stopped = true;
    };
  }, [load]);

  if (!configured) return <ChatShell step="Challenges" title="No database behind this build">{null}</ChatShell>;
  if (loading || (user && items === null && !problem)) {
    return <ChatShell step="Challenges" title="One moment">{null}</ChatShell>;
  }
  if (!user) {
    return (
      <ChatShell step="Challenges" title="Sign in first">
        <Link href="/seasons" className="text-gold underline">
          My seasons
        </Link>
      </ChatShell>
    );
  }

  const list = items ?? [];
  return (
    <ChatShell step="Challenges" title={list.some((i) => i.open && !i.entered && i.yours) ? "One is open" : "The challenges"}>
      {problem ? <p className="mb-4 text-sm text-fire">{problem}</p> : null}
      <p className="mb-5 flex gap-5 text-sm">
        <Link href={`/season/${seasonId}/bunker`} className="text-gold underline">
          The bunker
        </Link>
        <Link href={`/season/${seasonId}/exile`} className="text-gold underline">
          Exile Island
        </Link>
      </p>
      {list.length === 0 ? (
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-mute">
          Nothing has dropped yet. The first challenge lands as a notification the moment it opens.
        </p>
      ) : (
        <ul className="space-y-3">
          {list.map((i) => (
            <li key={i.id}>
              <Link
                href={`/season/${seasonId}/challenges/${i.id}`}
                className={`block rounded-2xl border bg-night-2 p-5 transition hover:border-gold ${
                  i.open && !i.entered && i.yours ? "border-fire" : "border-edge"
                }`}
              >
                <div className="flex items-center gap-3">
                  <KindBadge who={whoAgainst(i.kind, i.perTribe && !i.exile)} />
                  <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">
                    {i.week} · {i.exile ? "Exile Island" : kindWords(i.kind, i.perTribe)}
                  </p>
                </div>
                <h2 className="mt-1 text-2xl text-sand">{i.name}</h2>
                <p className="mt-2 text-sm text-mute">
                  {i.entered
                    ? "Your entry is in."
                    : !i.open
                      ? "Closed. The results are in."
                      : i.yours
                        ? `Open until ${closes(i.deadlineAt)}.`
                        : "Open, for the players who were here when it dropped."}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ChatShell>
  );
}
