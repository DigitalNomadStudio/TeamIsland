"use client";

/**
 * "Run the next thing", for whoever runs the season. Shows what is next on the
 * calendar and runs it now: a trial game moves one thing after the next instead of
 * waiting for Wednesday night. Everything after it moves up to match.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import { ISLAND_TIME_ZONE } from "@/modules/game-core";
import type { NextThing, WhatIsNext } from "@/lib/firebase/clock-server";
import { runNextThing, whatIsNext } from "@/app/season/[id]/roster/clock-actions";

function timeOf(iso: string): string {
  return new Date(iso).toLocaleString("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ISLAND_TIME_ZONE,
  });
}

const line = (t: NextThing) => `${t.label} · ${t.words}`;

export function NextThingCard({ seasonId, user, seasonVersion }: { seasonId: string; user: User; seasonVersion: string }) {
  const [next, setNext] = useState<WhatIsNext | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // Asked again whenever the season changes, which is what running a thing does.
  // Set from the answer only.
  useEffect(() => {
    let stopped = false;
    void (async () => {
      try {
        const answer = await whatIsNext(await user.getIdToken(), seasonId);
        if (!stopped) setNext(answer);
      } catch {
        // No signal. The next change to the season asks again.
      }
    })();
    return () => {
      stopped = true;
    };
  }, [user, seasonId, seasonVersion]);

  if (!next || (!next.canRun && !next.reason)) return null;

  async function run() {
    if (!next || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const answer = await runNextThing(await user.getIdToken(), seasonId, next.next[0]?.at);
      if (answer.ok) {
        setDone(answer.did.map((t) => t.words).join(", and "));
      } else {
        setProblem(answer.message);
      }
      setNext(await whatIsNext(await user.getIdToken(), seasonId));
    } catch {
      setProblem("No signal. Nothing has moved; try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-gold/50 bg-gold/5 p-5" aria-label="Run the next thing">
      <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">Next on the calendar</p>
      {next.canRun ? (
        <>
          {next.next.map((t) => (
            <p key={line(t)} className="mt-2 text-xl text-sand">
              {line(t)}
            </p>
          ))}
          <p className="mt-1 text-sm text-mute">Due {timeOf(next.next[0].at)}.</p>
          <button
            type="button"
            onClick={run}
            disabled={busy}
            className="mt-4 w-full rounded-full bg-gold py-3 font-semibold text-night disabled:opacity-40"
          >
            {busy ? "One moment" : "Run it now"}
          </button>
          <p className="mt-2 text-xs text-mute">Everything after it moves up to match.</p>
          {next.after.length > 0 ? (
            <p className="mt-3 text-sm text-mute">After that: {next.after.map(line).join("; ")}.</p>
          ) : null}
        </>
      ) : (
        <p className="mt-2 text-mute">
          {next.reason}{" "}
          {/finale/i.test(next.reason ?? "") ? (
            <Link href={`/season/${seasonId}/finale`} className="text-gold underline">
              Go to the finale
            </Link>
          ) : null}
        </p>
      )}
      {done ? (
        <p role="status" className="mt-3 text-sm text-leaf">
          Done: {done}.
        </p>
      ) : null}
      {problem ? (
        <p role="alert" className="mt-3 text-sm text-fire">
          {problem}
        </p>
      ) : null}
    </section>
  );
}
