"use client";

/**
 * Every season this person is in, and what they are in each one.
 *
 * This is the screen that makes an account worth having: a coach can run the
 * under 12s on Saturday and play in the Thursday night season, and they are the
 * same person in both with a different job in each.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Membership } from "@/modules/game-core";
import { useUser, signOutNow } from "@/lib/firebase/auth";
import { watchMySeasons } from "@/lib/firebase/users";
import { SignInPanel } from "./SignInPanel";

const ROLE_WORDS: Record<Membership["role"], string> = {
  organiser: "You run this one",
  "offsider": "You help run this one",
  player: "You play in this one",
};

export function MySeasonsScreen() {
  const { user, loading, configured } = useUser();
  const [seasons, setSeasons] = useState<Membership[] | null>(null);

  useEffect(() => {
    if (!user) return;
    return watchMySeasons(user.uid, setSeasons, () => setSeasons([]));
  }, [user]);

  if (!configured) {
    return <Shell title="No database behind this build">{null}</Shell>;
  }

  if (loading) return <Shell title="One moment">{null}</Shell>;

  if (!user) {
    return (
      <Shell title="My seasons">
        <p className="max-w-prose text-mute">Sign in to see the seasons you are in.</p>
        <div className="mt-8">
          <SignInPanel onDone={() => undefined} />
        </div>
      </Shell>
    );
  }

  return (
    <Shell title="My seasons">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-edge bg-night-2 px-4 py-4">
        <p className="min-w-0 text-mute">
          You&rsquo;re signed in as
          <span className="block truncate text-lg font-semibold text-sand">{user.displayName || user.email}</span>
          {user.displayName && user.email ? <span className="block truncate text-sm">{user.email}</span> : null}
        </p>
        <button
          type="button"
          onClick={signOutNow}
          className="press rounded-full border-2 border-gold px-5 py-2.5 font-semibold text-gold hover:bg-gold hover:text-night"
        >
          Log out
        </button>
      </div>

      {seasons === null ? (
        <p className="mt-8 text-mute">Looking them up.</p>
      ) : seasons.length === 0 ? (
        <div className="mt-8">
          <p className="max-w-prose text-mute">
            You are not in any seasons yet. Either somebody sends you a link, or you set one up
            yourself.
          </p>
          <Link
            href="/setup"
            className="mt-6 inline-block rounded-md bg-fire px-6 py-3 font-display text-xl text-night transition hover:bg-gold"
          >
            Set up a season
          </Link>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-edge rounded-md border border-edge">
          {[...seasons]
            .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt))
            .map((m) => (
              <li key={m.seasonId} className="flex flex-wrap items-center gap-3 px-4 py-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg text-sand">{m.seasonName || "Unnamed season"}</p>
                  <p className="text-sm text-mute">{ROLE_WORDS[m.role]}</p>
                </div>
                <Link
                  href={`/season/${m.seasonId}`}
                  className="rounded-md bg-fire px-4 py-2 text-sm font-semibold text-night transition hover:bg-gold"
                >
                  Camp
                </Link>
                <Link
                  href={`/season/${m.seasonId}/chats`}
                  className="rounded-md border border-edge px-4 py-2 text-sm text-sand transition hover:border-gold"
                >
                  Chats
                </Link>
                <Link
                  href={`/season/${m.seasonId}/challenges`}
                  className="rounded-md border border-edge px-4 py-2 text-sm text-sand transition hover:border-gold"
                >
                  Challenges
                </Link>
                <Link
                  href={m.role === "player" ? `/season/${m.seasonId}/departure-lounge` : `/season/${m.seasonId}/roster`}
                  className="rounded-md border border-edge px-4 py-2 text-sm text-sand transition hover:border-gold"
                >
                  Open
                </Link>
              </li>
            ))}
        </ul>
      )}
    </Shell>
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
