"use client";

/**
 * What a player sees when they tap the link in the group chat.
 *
 * The link carries the authority, not the identity. So: a word on what this
 * is, then sign in as yourself, then the season and the spot, then payment.
 * Whatever role the organiser put on the link is what they arrive with, and
 * the rules check that against the link rather than trusting the screen.
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  isValidCodeShape,
  joinCheck,
  normaliseCode,
  remainingSeats,
  rosterFromInvite,
  type Invite,
} from "@/modules/game-core";
import { useUser } from "@/lib/firebase/auth";
import { getInvite, joinSeason } from "@/lib/firebase/seasons";
import { firebaseConfigured } from "@/lib/firebase/client";
import { SignInPanel } from "@/components/account/SignInPanel";

export function JoinScreen({ code }: { code: string }) {
  const router = useRouter();
  const tidyCode = normaliseCode(code);
  const configured = firebaseConfigured();
  const { user, loading } = useUser();

  // Known from the URL and the build, so derived rather than stored.
  const blocked = !configured
    ? "This build has no database behind it yet."
    : !isValidCodeShape(tidyCode)
      ? "That code is not the right shape. Check the link you were sent."
      : null;

  const [invite, setInvite] = useState<Invite | null>(null);
  const [lookedUp, setLookedUp] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [photoConsent, setPhotoConsent] = useState(false);
  const [joining, setJoining] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // The invite is only readable once somebody is signed in, which is exactly
  // the order the organiser asked for: sign in, then see the season.
  useEffect(() => {
    if (blocked || !user) return;
    let live = true;
    (async () => {
      try {
        const found = await getInvite(tidyCode);
        if (!live) return;
        setInvite(found);
        setLookedUp(true);
      } catch {
        if (!live) return;
        setProblem("Could not reach the island. Check your connection and reload.");
        setLookedUp(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [tidyCode, blocked, user]);

  const nameToUse = (nameTouched ? displayName : displayName || user?.displayName || "").trim();

  const join = async () => {
    if (!invite || !user || joining) return;
    setJoining(true);
    setProblem(null);
    try {
      const result = await joinSeason(tidyCode, user.uid, nameToUse, photoConsent);
      if (result.ok) {
        // Finn first: a new player hears the rules before the lounge, and the
        // guide hands them on to the lounge when it is done.
        router.push(`/season/${invite.seasonId}/guide`);
      } else {
        setProblem(result.message);
        setJoining(false);
      }
    } catch {
      setProblem("That did not go through. Have another go.");
      setJoining(false);
    }
  };

  if (blocked) {
    return (
      <Shell title="This link is a dead end">
        <p className="text-mute">{blocked}</p>
        <Home />
      </Shell>
    );
  }

  if (loading) return <Shell title="One moment">{null}</Shell>;

  // Step one: who are you? No season detail yet, because the rules will not hand
  // it over to somebody who has not signed in.
  if (!user) {
    return (
      <Shell title="You&rsquo;ve been put up for a season">
        <p className="max-w-prose text-mute">
          TeamIsland is a reality-show elimination game for your club, your mates or your
          workmates. Real-world challenges win immunity. The scheming, the alliances and the votes
          happen in the app. Last one standing wins.
        </p>
        <p className="mt-3 max-w-prose text-mute">
          Sign in and we&rsquo;ll show you which season this is.
        </p>
        <div className="mt-8">
          <SignInPanel onDone={() => undefined} />
        </div>
      </Shell>
    );
  }

  if (!lookedUp) return <Shell title="Finding the island">{null}</Shell>;

  if (!invite) {
    return (
      <Shell title="This link is a dead end">
        <p className="text-mute">{problem ?? "That code does not match a season."}</p>
        <Home />
      </Shell>
    );
  }

  const roster = rosterFromInvite(invite);
  const left = remainingSeats(invite, roster);
  const preview = joinCheck(invite, roster, nameToUse, { userId: user.uid });
  const canJoin = preview.ok && !joining;

  return (
    <Shell title={invite.seasonName || "A season on the island"}>
      <p className="max-w-prose text-mute">
        Eight weeks, real-world challenges, one torch going out at a time. You win immunity by
        doing the challenges, and you survive the vote by being good at the rest of it.
      </p>

      <p className="mt-4 text-mute">
        <strong className="text-gold">{left}</strong> of {invite.capacity}{" "}
        {left === 1 ? "spot" : "spots"} left
        {invite.paymentMode === "pay-as-you-play" ? " · $5 to play" : " · already paid for"}
        {invite.role !== "player" && (
          <>
            {" · "}
            <strong className="text-gold">you&rsquo;ll be a {invite.role}</strong>
          </>
        )}
      </p>

      <div className="mt-8 max-w-md">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-mute">
            The name your group knows you by
          </span>
          <input
            className="w-full rounded-md border border-edge bg-night px-3 py-2 text-sand outline-none focus:border-gold"
            placeholder="Ash Donnelly"
            value={nameTouched ? displayName : (displayName || user.displayName || "")}
            maxLength={40}
            onChange={(e) => {
              setNameTouched(true);
              setDisplayName(e.target.value);
            }}
          />
        </label>

        <label className="mt-4 flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={photoConsent}
            onChange={(e) => setPhotoConsent(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[#ff7417]"
          />
          <span className="text-sm text-mute">
            My photos can be used inside this game — shown to the other players, judged by
            them, and in the team collage at the end. Never anywhere outside it. Without this
            tick you can still play; the game runs without photo challenges.
          </span>
        </label>

        <button
          type="button"
          onClick={join}
          disabled={!canJoin}
          className={`mt-6 w-full rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition sm:w-auto ${
            canJoin ? "cursor-pointer hover:bg-gold" : "cursor-not-allowed opacity-60"
          }`}
        >
          {joining ? "Taking your spot…" : "Take my spot"}
        </button>

        {problem && (
          <p role="alert" className="mt-3 text-sm text-fire">
            {problem}
          </p>
        )}
        {!problem && !preview.ok && nameToUse.length > 0 && (
          <p className="mt-3 text-sm text-sand-2">{preview.message}</p>
        )}
      </div>
    </Shell>
  );
}

function Home() {
  return (
    <p className="mt-4 text-mute">
      <Link href="/" className="text-gold underline">
        See what TeamIsland is
      </Link>
    </p>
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
