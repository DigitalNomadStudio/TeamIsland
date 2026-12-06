"use client";

/**
 * The departure lounge: where a player lands after taking a spot, and where
 * they come back to until the season starts.
 *
 * Called a lounge rather than a waiting room because that is what the wait is
 * for. Everybody is packed and listed; the island opens when the organiser
 * says so.
 *
 * Two jobs: get the $5 paid, and make the wait feel like something is coming.
 * Decision (5 Dec 2026): payment gates entry, so nobody is in the season proper
 * until the money is there.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  summarisePlan,
  takenSeats,
  type Season,
  type Player,
} from "@/modules/game-core";
import { useUser } from "@/lib/firebase/auth";
import { watchSeason, watchMyPlayer, watchPlayers } from "@/lib/firebase/seasons";

export function DepartureLoungeScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const [season, setSeason] = useState<Season | null>(null);
  const [me, setMe] = useState<Player | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [refused, setRefused] = useState(false);

  useEffect(() => watchSeason(seasonId, setSeason, () => setRefused(true)), [seasonId]);
  useEffect(() => watchPlayers(seasonId, setPlayers), [seasonId]);
  useEffect(() => {
    if (!user) return;
    return watchMyPlayer(seasonId, user.uid, setMe);
  }, [seasonId, user]);

  if (!configured) {
    return <Shell title="No database behind this build">{null}</Shell>;
  }

  if (loading || (!season && !refused)) {
    return <Shell title="One moment">{null}</Shell>;
  }

  if (!user || refused || !season) {
    return (
      <Shell title="You&rsquo;re not in this one">
        <p className="max-w-prose text-mute">
          If somebody sent you a link to join this season, open that instead.
        </p>
        <p className="mt-4 text-mute">
          <Link href="/seasons" className="text-gold underline">
            My seasons
          </Link>
        </p>
      </Shell>
    );
  }

  const taken = takenSeats(players);
  const capacity = season.setup.playerCount;
  const waitingOn = Math.max(0, capacity - taken);
  const paidCount = players.filter((p) => p.paid).length;
  const owesMoney = me && !me.paid && season.setup.paymentMode === "pay-as-you-play";

  return (
    <Shell kicker="The departure lounge" title={season.setup.name || "Your season"}>
      <p className="max-w-prose text-mute">{summarisePlan(season.plan)}</p>
      <p className="mt-3 max-w-prose text-mute">
        You have your spot. This is where everybody waits while the rest of the group takes
        theirs, and the island opens the moment the organiser starts the season.
      </p>

      {owesMoney && (
        <section className="mt-8 rounded-md border border-fire bg-night-2 p-4">
          <h2 className="text-2xl text-gold">Your $5</h2>
          <p className="mt-1 max-w-prose text-sm text-mute">
            Your spot is held but not paid for, and the season cannot start without it. Payment is
            the last thing we are wiring up; for now the organiser can tick you off once you have
            squared up with them.
          </p>
          <button
            type="button"
            disabled
            className="mt-4 cursor-not-allowed rounded-md bg-fire px-5 py-3 font-display text-xl text-night opacity-60"
          >
            Pay my $5
          </button>
          <p className="mt-2 text-xs text-sand-2">The payment link lands here shortly.</p>
        </section>
      )}

      {me?.paid && (
        <section className="mt-8 rounded-md border border-edge bg-night-2 p-4">
          <h2 className="text-2xl text-gold">You&rsquo;re checked in</h2>
          <p className="mt-1 max-w-prose text-sm text-mute">
            Nothing else to do but wait. Keep the app on your home screen: the first challenge
            drops with a deadline, and you will want to know about it the moment it lands.
          </p>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-2xl text-gold">Who&rsquo;s in the lounge</h2>
        <p className="mt-1 text-mute">
          <strong className="text-gold">{taken}</strong> of {capacity} in
          {" · "}
          <strong className="text-gold">{paidCount}</strong> paid
          {waitingOn > 0 && (
            <>
              {" · "}waiting on {waitingOn} more
            </>
          )}
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {[...players]
            .sort((a, b) => a.displayName.localeCompare(b.displayName))
            .map((p) => (
              <li
                key={p.id}
                className={`rounded-full border px-3 py-1 text-sm ${
                  p.paid ? "border-leaf text-sand" : "border-edge text-mute"
                }`}
              >
                {p.displayName}
                {p.id === user.uid && " (you)"}
              </li>
            ))}
        </ul>
      </section>

      <section className="mt-8 rounded-md border border-edge bg-night-2 p-4">
        <h2 className="text-xl text-gold">What happens on the island</h2>
        <ul className="mt-2 max-w-prose space-y-2 text-sm text-mute">
          <li>A challenge drops to every phone with a deadline. You do it wherever you are.</li>
          <li>Photo or video proof, stamped with the time and the place. No gallery uploads.</li>
          <li>Top scorer wins immunity and cannot be voted out that week.</li>
          <li>Everyone else schemes in private chats until council night.</li>
          <li>Secret votes, revealed one at a time. A torch goes out.</li>
          <li>Voted off is not over: Exile Island keeps you playing, and one of you fights back in.</li>
        </ul>
      </section>

      <p className="mt-8 text-sm text-mute">
        Nobody leaves the lounge until the organiser calls it. We will push a notification the
        moment the island opens.
      </p>
    </Shell>
  );
}

function Shell({
  title,
  kicker,
  children,
}: {
  title: string;
  /** Names the screen above the season's own name, so the lounge is a place. */
  kicker?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 lg:px-8">
      {kicker && (
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-mute">{kicker}</p>
      )}
      <h1 className="text-4xl text-sand sm:text-5xl">{title}</h1>
      <div className="mt-3">{children}</div>
    </div>
  );
}
