"use client";

/**
 * The secret puzzle. One player a week gets it: the best in the tribe that isn't going to
 * council. Five minutes on one coded line, and a hidden immunity idol if they crack it.
 *
 * Everybody else who opens this sees the same nothing, and it never says who has it. The
 * answer is checked on the server, so it is never on the phone to be found.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { nowMs } from "@/modules/game-core";
import { useUser } from "@/lib/firebase/auth";
import type { IdolView } from "@/lib/firebase/idols-server";
import { guessIdol, myIdol, openIdolPuzzle } from "@/app/season/[id]/idol/actions";
import { ChatShell } from "@/components/chat/parts";
import { clock } from "./surfaces/countdown";

const ALPHABET = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

export function IdolScreen({ seasonId }: { seasonId: string }) {
  const { user, loading } = useUser();
  const [view, setView] = useState<IdolView | null>(null);
  /** When the clock runs out on this phone, worked out from how long the server said was left. */
  const [endsAtMs, setEndsAtMs] = useState<number | null>(null);
  const [leftMs, setLeftMs] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  function show(next: IdolView) {
    setView(next);
    setLeftMs(next.leftMs ?? null);
    setEndsAtMs(next.leftMs === undefined ? null : nowMs() + next.leftMs);
  }

  useEffect(() => {
    if (!user) return;
    let stopped = false;
    void (async () => {
      try {
        const got = await myIdol(await user.getIdToken(), seasonId);
        if (!stopped) show(got);
      } catch {
        if (!stopped) setProblem("No signal. Try again in a moment.");
      }
    })();
    return () => {
      stopped = true;
    };
  }, [user, seasonId]);

  useEffect(() => {
    if (endsAtMs === null) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, endsAtMs - nowMs());
      setLeftMs(left);
      if (left > 0) return;
      window.clearInterval(timer);
      setView((v) => (v?.stage === "playing" ? { ...v, stage: "missed" } : v));
    }, 250);
    return () => window.clearInterval(timer);
  }, [endsAtMs]);

  async function ask(what: (token: string) => Promise<IdolView & { wrong?: boolean }>) {
    if (!user || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const got = await what(await user.getIdToken());
      show(got);
      if (got.wrong) setProblem("Not it. Have another go.");
    } catch {
      setProblem("No signal. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (loading || (user && !view && !problem)) return <ChatShell step="Just for you" title="One moment">{null}</ChatShell>;

  const back = (
    <p className="mt-8 text-sm">
      <Link href={`/season/${seasonId}/chats`} className="text-gold underline">
        Back to the chats
      </Link>
    </p>
  );
  const holding =
    view && view.held > 0 ? (
      <p className="mt-5 rounded-2xl border border-gold bg-gold/10 p-5 text-txt">
        You have {view.held === 1 ? "a hidden immunity idol" : `${view.held} hidden immunity idols`}. Play one at tribal council
        while voting is open, and every vote against you that night counts for nothing.
      </p>
    ) : null;

  if (view?.stage === "ready") {
    return (
      <ChatShell step="Just for you" title="The secret puzzle">
        <div className="rounded-2xl border-2 border-gold bg-gold/10 p-5">
          <p className="text-xl leading-snug text-sand">You had the best score in your tribe, so this is yours alone.</p>
          <p className="mt-3 text-txt">
            It&apos;s one sentence in code. Every letter has moved the same number of places along the alphabet. Work out what it
            says and you win a hidden immunity idol.
          </p>
          <p className="mt-3 text-txt">You have five minutes and as many guesses as you like. You only get one go at it.</p>
        </div>
        <p className="mt-4 text-center text-mute">
          Your tribe knows you have the puzzle. They won&apos;t be told whether you solve it.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void ask((t) => openIdolPuzzle(t, seasonId))}
          className="mt-5 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-50"
        >
          Start the five minutes
        </button>
        {problem ? <p className="mt-3 text-center text-sm text-fire">{problem}</p> : null}
        {holding}
      </ChatShell>
    );
  }

  if (view?.stage === "playing" && view.coded) {
    return (
      <ChatShell step="Just for you" title="The secret puzzle">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.trim()) void ask((t) => guessIdol(t, seasonId, typed));
          }}
        >
          <p className="text-center font-display text-5xl text-gold tabular-nums">{clock(leftMs ?? 0)}</p>
          <p className="mt-4 rounded-2xl border border-gold/40 bg-night-2 p-5 text-center font-mono text-2xl leading-relaxed font-semibold tracking-wide break-words text-sand">
            {view.coded}
          </p>
          <ul aria-hidden className="mt-3 grid grid-cols-13 text-center font-mono text-mute">
            {ALPHABET.map((letter) => (
              <li key={letter}>{letter}</li>
            ))}
          </ul>
          <p className="mt-3 text-center text-sm text-mute">
            Every letter has moved the same number of places. Start with the shortest word.
          </p>
          <label htmlFor="idol-guess" className="mt-5 block text-txt">
            What does it say?
          </label>
          <textarea
            id="idol-guess"
            rows={2}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="mt-2 w-full rounded-xl border border-edge bg-night p-3 text-lg text-txt"
          />
          {problem ? (
            <p role="status" className="mt-2 text-sm text-fire">
              {problem}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy || !typed.trim()}
            className="mt-4 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-50"
          >
            That&apos;s it
          </button>
        </form>
      </ChatShell>
    );
  }

  if (view?.stage === "found") {
    return (
      <ChatShell step="Just for you" title="You found the idol">
        <p className="rounded-2xl border border-leaf bg-leaf/10 p-5 text-lg text-sand">
          You cracked it. Nobody else has been told, and nobody will be. Telling them is up to you.
        </p>
        {holding}
        {back}
      </ChatShell>
    );
  }

  if (view?.stage === "missed") {
    return (
      <ChatShell step="Just for you" title="No idol this time">
        <p className="rounded-2xl border border-edge bg-night-2 p-5 text-lg text-txt">
          The time ran out. Nobody else has been told, so your tribe can&apos;t be sure you don&apos;t have one.
        </p>
        {holding}
        {back}
      </ChatShell>
    );
  }

  return (
    <ChatShell step="Just for you" title="Nothing here right now">
      <p className="text-mute">{problem ?? "The best player in the tribe that isn't going to council gets a secret puzzle here."}</p>
      {holding}
      {back}
    </ChatShell>
  );
}
