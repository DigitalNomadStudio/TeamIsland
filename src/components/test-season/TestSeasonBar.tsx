"use client";

/**
 * The bar along the bottom of every screen in a test season: what is on now, a way to
 * get to it, who everybody is waiting for, and for whoever runs it, Next.
 *
 * Shows nothing at all in a real season. On a challenge somebody still has to do, it sits
 * at the end of the page instead of over it, because the games need the whole screen.
 */
import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { User } from "firebase/auth";
import type { Season } from "@/modules/game-core";
import type { TestSeasonStatus } from "@/lib/firebase/test-season-server";
import { useUser } from "@/lib/firebase/auth";
import { watchSeason } from "@/lib/firebase/seasons";
import { FeedbackButton } from "@/components/feedback/FeedbackButton";

/**
 * A plain request and not a server action: those go one at a time, and a slow answer
 * here would hold up somebody's vote or their score.
 */
async function call<T>(user: User, seasonId: string, step?: string): Promise<T> {
  const answer = await fetch(`/api/test-season/${seasonId}`, {
    method: step === undefined ? "GET" : "POST",
    headers: { authorization: `Bearer ${await user.getIdToken()}`, "content-type": "application/json" },
    body: step === undefined ? undefined : JSON.stringify({ step }),
    cache: "no-store",
  });
  if (!answer.ok) throw new Error(`The test season said ${answer.status}.`);
  return (await answer.json()) as T;
}

/** How often to ask again. Quick enough to see the other phone finish. */
const ASK_EVERY_MS = 6_000;

export function TestSeasonBar({ seasonId }: { seasonId: string }) {
  const { user } = useUser();
  const [season, setSeason] = useState<Season | null>(null);

  // Not allowed to read it means not in it, and the screen above says so.
  useEffect(() => {
    if (!user) return;
    return watchSeason(seasonId, setSeason, () => setSeason(null));
  }, [user, seasonId]);

  if (!user || !season?.testSeason) return null;
  return <Bar seasonId={seasonId} version={season.updatedAt} user={user} />;
}

function Bar({ seasonId, version, user }: { seasonId: string; version: string; user: User }) {
  const path = usePathname();
  const [status, setStatus] = useState<TestSeasonStatus | null>(null);
  /** Where the season was when this screen loaded. Later than that, the screen is out of date. */
  const [arrivedAt, setArrivedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** The moment Next was pressed for once already, with somebody still to go. */
  const [askedAt, setAskedAt] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const ask = useCallback(async () => {
    try {
      const answer = await call<TestSeasonStatus | null>(user, seasonId);
      if (!answer) return;
      setStatus(answer);
      setArrivedAt((was) => was ?? answer.step);
    } catch {
      // No signal for a moment. The next ask tries again.
    }
  }, [user, seasonId]);

  // Asks on a beat, and straight away when the season moves or the page changes.
  useEffect(() => {
    let timer: number | undefined;
    let stopped = false;
    const run = async () => {
      if (document.visibilityState === "visible") await ask();
      if (!stopped) timer = window.setTimeout(run, ASK_EVERY_MS);
    };
    void run();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [ask, path, version]);

  if (!status) return null;

  const waiting = [...(status.yourTurn ? ["you"] : []), ...status.waitingFor];

  async function next() {
    if (!status || busy) return;
    // Next can't be taken back, so it asks once if it would leave somebody out.
    if (waiting.length > 0 && askedAt !== status.step) {
      setAskedAt(status.step);
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const answer = await call<{ ok: true } | { ok: false; message: string }>(user, seasonId, status.step);
      if (!answer.ok) {
        setProblem(answer.message);
        await ask();
        return;
      }
      // Already on the beach: the tribes come out there by themselves, countdown and all.
      if (status.step === "digging" && path === status.href) {
        await ask();
        return;
      }
      // Straight to whatever is on now. A full load, so the screen starts fresh.
      const after = await call<TestSeasonStatus | null>(user, seasonId);
      if (after) window.location.assign(after.href);
    } catch {
      setProblem("No signal. Have another go in a moment.");
    } finally {
      setBusy(false);
    }
  }

  // A chat needs its typing box at the bottom of the screen, so there the bar goes under it.
  const digging = status.step === "digging" && status.yourTurn && path === status.href;
  const playing = digging || path === status.mapAt || (status.yourTurn && /\/(challenges\/.+|idol$)/.test(path)) || /\/chats\/.+/.test(path);
  return (
    <>
      {playing ? null : <div className="h-56" aria-hidden />}
      <aside
        aria-label="Test season"
        className={`border-t border-gold bg-night-2 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] ${
          playing ? "mt-10" : "fixed inset-x-0 bottom-0 z-40"
        }`}
      >
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sand">{status.now}</p>
              <p className="text-sm text-mute" role="status">
                {waiting.length > 0
                  ? `Waiting for ${waiting.join(" and ")}.`
                  : status.runs && status.next
                    ? "Ready when you are."
                    : status.next
                      ? `Next up: ${lowerFirst(status.next)}.`
                      : "Nothing for you to do right now."}
              </p>
            </div>
            {status.yourTurn && path === status.href && arrivedAt === status.step ? null : (
              <button
                type="button"
                // A full load even when it is the screen they are on, so it shows what has changed.
                onClick={() => window.location.assign(status.href)}
                className={`shrink-0 rounded-full px-5 py-2 font-semibold ${
                  status.yourTurn ? "bg-fire text-night" : "border border-edge text-txt"
                }`}
              >
                {status.yourTurn ? "Go there" : "See it"}
              </button>
            )}
          </div>
          {status.runs && status.next ? (
            <button
              type="button"
              onClick={() => void next()}
              disabled={busy}
              className="mt-3 w-full rounded-full bg-gold py-3 font-semibold text-night disabled:opacity-50"
            >
              {busy
                ? "One moment…"
                : waiting.length > 0 && askedAt === status.step
                  ? `Move on without ${waiting.join(" and ")}? Press again`
                  : `Next: ${lowerFirst(status.next)}`}
            </button>
          ) : null}
          <FeedbackButton user={user} path={path} moment={status.now} className="mt-2 w-full text-sm" />
          {problem ? (
            <p role="alert" className="mt-2 text-sm text-fire">
              {problem}
            </p>
          ) : null}
        </div>
      </aside>
    </>
  );
}

const lowerFirst = (words: string) => words.charAt(0).toLowerCase() + words.slice(1);
