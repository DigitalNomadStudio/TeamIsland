"use client";

/**
 * One button that makes a season two people can play in an afternoon, and then the
 * code the second person joins with. Under it, one that stops the seasons already going.
 */
import { useState } from "react";
import type { User } from "firebase/auth";
import Link from "next/link";
import { MAX_NAME_LENGTH, nextMondayISO } from "@/modules/game-core";
import { COMPUTER_PLAYERS } from "@/modules/test-season";
import { useUser } from "@/lib/firebase/auth";
import { startTestSeason, stopTestSeasons } from "@/app/test-season/actions";
import { SignInPanel } from "@/components/account/SignInPanel";

export function StartTestSeason() {
  const { user, loading, configured } = useUser();
  const [typed, setTyped] = useState<string | null>(null);
  const [photos, setPhotos] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [made, setMade] = useState<{ seasonId: string; link: string } | null>(null);
  const [copied, setCopied] = useState(false);

  if (!configured) return <Shell title="No database behind this build">{null}</Shell>;
  if (loading) return <Shell title="One moment">{null}</Shell>;
  if (!user) {
    return (
      <Shell title="Test season">
        <p className="max-w-prose text-mute">Sign in first, on the device that will run the season.</p>
        <div className="mt-8">
          <SignInPanel onDone={() => undefined} />
        </div>
      </Shell>
    );
  }

  const name = typed ?? user.displayName ?? "";

  async function start() {
    if (!user || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const answer = await startTestSeason(await user.getIdToken(), {
        name,
        photoConsent: photos,
        startDate: nextMondayISO(),
      });
      if (answer.ok && answer.seasonId && answer.code) {
        setMade({ seasonId: answer.seasonId, link: `${window.location.origin}/join/${answer.code}` });
        window.scrollTo(0, 0);
      } else setProblem(answer.message ?? "That did not go through. Try again.");
    } catch {
      setProblem("That did not go through. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (made) {
    return (
      <Shell title="Your season is ready">
        <p className="max-w-prose text-mute">On the second phone, open this address and take a spot.</p>
        <p className="mt-4 rounded-2xl border border-gold bg-gold/10 p-5 text-xl break-all text-sand select-all">{made.link}</p>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(made.link).then(() => setCopied(true));
          }}
          className="mt-3 rounded-full border border-edge px-5 py-2 text-txt"
        >
          {copied ? "Copied" : "Copy the address"}
        </button>
        <p className="mt-8">
          <Link
            href={`/season/${made.seasonId}/departure-lounge`}
            className="inline-block rounded-md bg-fire px-6 py-3 font-display text-xl text-night hover:bg-gold"
          >
            Go to the departure lounge
          </Link>
        </p>
      </Shell>
    );
  }

  return (
    <Shell title="Test season">
      <p className="max-w-prose text-mute">
        Fourteen players: you, one more person on another phone, and {COMPUTER_PLAYERS.length} played by the computer. You
        run it and play in it. A Next button moves the game on when everybody is done.
      </p>
      <label className="mt-6 block max-w-md">
        <span className="mb-1 block text-xs font-semibold tracking-wide text-mute uppercase">Your name in the game</span>
        <input
          className="w-full rounded-md border border-edge bg-night px-3 py-2 text-sand outline-none focus:border-gold"
          value={name}
          maxLength={MAX_NAME_LENGTH}
          onChange={(e) => setTyped(e.target.value)}
        />
      </label>
      <label className="mt-4 flex max-w-md cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={photos}
          onChange={(e) => setPhotos(e.target.checked)}
          className="mt-1 h-4 w-4 accent-[#ff7417]"
        />
        <span className="text-sm text-mute">
          My photos can be used inside this game. The second player has to tick this too, or there are no photo challenges.
        </span>
      </label>
      <button
        type="button"
        onClick={() => void start()}
        disabled={busy || name.trim().length < 2}
        className="mt-6 rounded-md bg-fire px-6 py-3 font-display text-xl text-night hover:bg-gold disabled:opacity-50"
      >
        {busy ? "Making it…" : "Make a test season"}
      </button>
      {problem ? (
        <p role="alert" className="mt-3 text-sm text-fire">
          {problem}
        </p>
      ) : null}
      <StopTestSeasons user={user} />
    </Shell>
  );
}

/** A test season left alone keeps going by the calendar and keeps sending messages. */
function StopTestSeasons({ user }: { user: User }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  async function stop() {
    if (busy) return;
    // It can't be started again, so it asks once.
    if (!sure) {
      setSure(true);
      setSaid(null);
      return;
    }
    setBusy(true);
    try {
      const answer = await stopTestSeasons(await user.getIdToken());
      if (!answer.ok) setSaid(answer.message);
      else if (answer.stopped === 0) setSaid("You have no test seasons going.");
      else setSaid(answer.stopped === 1 ? "Stopped. It won't send any more messages." : `All ${answer.stopped} stopped. They won't send any more messages.`);
    } catch {
      setSaid("That did not go through. Try again.");
    } finally {
      setBusy(false);
      setSure(false);
    }
  }

  return (
    <section className="mt-12 border-t border-edge pt-6">
      <h2 className="text-2xl text-sand">Finished with one?</h2>
      <p className="mt-1 max-w-prose text-mute">
        A test season keeps going by itself, and keeps sending messages, until you stop it.
      </p>
      <button
        type="button"
        onClick={() => void stop()}
        disabled={busy}
        className={`mt-4 rounded-full border px-5 py-2.5 disabled:opacity-50 ${sure ? "border-fire text-fire" : "border-edge text-txt"}`}
      >
        {busy ? "Stopping…" : sure ? "Stop them for good? Press again" : "Stop my test seasons"}
      </button>
      {said ? (
        <p role="status" className="mt-3 text-sand">
          {said}
        </p>
      ) : null}
    </section>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 lg:px-8">
      <h1 className="text-4xl text-sand sm:text-5xl">{title}</h1>
      <div className="mt-3">{children}</div>
    </div>
  );
}
