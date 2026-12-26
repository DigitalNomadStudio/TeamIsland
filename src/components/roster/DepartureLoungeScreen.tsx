"use client";

/**
 * The departure lounge: where a player lands after taking a spot, and where
 * they come back to until the season starts.
 *
 * Called a lounge rather than a waiting room because that is what the wait is
 * for. Everybody is packed and listed; the island opens when the organiser
 * says so.
 *
 * Two jobs: get their share paid, and make the wait feel like something is coming.
 * Decision (5 Dec 2026): payment gates entry, so nobody is in the season proper
 * until the money is there.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  summarisePlan,
  takenSeats,
  timeLeft,
  renameCheck,
  MAX_NAME_LENGTH,
  type Season,
  type Player,
  type SplitStage,
  formatDollars,
  playerShareCents,
} from "@/modules/game-core";
import { useUser } from "@/lib/firebase/auth";
import {
  watchSeason,
  watchMyPlayer,
  watchPlayers,
  renamePlayer,
} from "@/lib/firebase/seasons";
import { NotifyButton } from "@/components/account/NotifyButton";
import { StartSeasonPanel } from "@/components/tribes/StartSeasonPanel";
import { Face } from "@/components/faces/Face";
import { FillBar } from "./FillBar";
import { LoungeCamera } from "./LoungeCamera";
import { LoungeSelfie } from "./LoungeSelfie";
import { useNow } from "./useNow";

export function DepartureLoungeScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const [season, setSeason] = useState<Season | null>(null);
  const [me, setMe] = useState<Player | null>(null);
  const [everybody, setPlayers] = useState<Player[]>([]);
  const now = useNow();
  const [refused, setRefused] = useState(false);
  // Name editing is opened by a tap and seeded from the player at that moment,
  // never from an effect: the live watcher would otherwise overwrite what is
  // being typed every time somebody else joins.
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [nameProblem, setNameProblem] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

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

  // Somebody whose unpaid spot went to the next in line is not in the lounge.
  const players = everybody.filter((p) => p.status !== "withdrawn");
  if (me?.status === "withdrawn") {
    return (
      <Shell title="Your spot has gone">
        <p className="max-w-prose text-mute">
          The time to pay ran out and somebody was waiting, so your spot in{" "}
          {season.setup.name || "this season"} went to the next in line. You can still go on standby
          for another one.
        </p>
        {season.inviteCode && (
          <Link
            href={`/join/${season.inviteCode}`}
            className="mt-6 inline-block rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition hover:bg-gold"
          >
            See if there is a spot
          </Link>
        )}
      </Shell>
    );
  }

  const taken = takenSeats(players);
  const capacity = season.setup.playerCount;
  const share = formatDollars(playerShareCents(capacity));
  const waitingOn = Math.max(0, capacity - taken);
  const paidCount = players.filter((p) => p.paid).length;
  const owesMoney = me && !me.paid && season.setup.paymentMode === "pay-as-you-play";
  const runs = season.organiserId === user.uid || me?.role === "offsider";
  const started = season.status !== "inviting" && season.status !== "draft";

  const saveName = async () => {
    if (!me || savingName) return;
    const check = renameCheck(players, me.id, draftName);
    if (!check.ok) {
      setNameProblem(check.message);
      return;
    }
    setSavingName(true);
    try {
      await renamePlayer(seasonId, me.id, check.name);
      setEditingName(false);
      setNameProblem(null);
    } catch {
      setNameProblem("That did not save. Try again in a moment.");
    } finally {
      setSavingName(false);
    }
  };

  return (
    <Shell kicker="The departure lounge" title={season.setup.name || "Your season"}>
      <p className="max-w-prose text-mute">{summarisePlan(season.plan)}</p>
      <p className="mt-3 max-w-prose text-mute">
        You have your spot. This is where everybody waits while the rest of the group takes
        theirs, and the island opens the moment the organiser starts the season.
      </p>

      {started && <IslandOpen seasonId={seasonId} stage={season.split?.stage} me={me} />}

      {!started && runs && (
        <section className="mt-8 rounded-md border border-gold bg-night-2 p-4">
          <h2 className="text-2xl text-gold">Start the season</h2>
          <div className="mt-2">
            <StartSeasonPanel season={season} players={players} user={user} />
          </div>
        </section>
      )}

      {owesMoney && (
        <section className="mt-8 rounded-md border border-fire bg-night-2 p-4">
          <h2 className="text-2xl text-gold">Your {share}</h2>
          <p className="mt-1 max-w-prose text-sm text-mute">
            Your spot is held but not paid for, and the season cannot start without it. Payment is
            the last thing we are wiring up; for now the organiser can tick you off once you have
            squared up with them.
          </p>
          {me.payBy && now > 0 && (
            <p className="mt-3 text-sand">
              {Date.parse(me.payBy) > now ? (
                <>
                  Your spot is safe for another{" "}
                  <strong className="tabular-nums text-gold">{timeLeft(me.payBy, now)}</strong>. After that
                  it can go to the next person in line.
                </>
              ) : (
                "Your time to pay is up. Your spot goes to the next person who wants one, so pay now to keep it."
              )}
            </p>
          )}
          <button
            type="button"
            disabled
            className="mt-4 cursor-not-allowed rounded-md bg-fire px-5 py-3 font-display text-xl text-night opacity-60"
          >
            Pay my {share}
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

      {me && <LoungeSelfie me={me} />}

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
        <FillBar taken={taken} paid={paidCount} capacity={capacity} />
        {/* The lounge used to go quiet at the exact moment it should speak up:
            the "waiting on N more" clause simply vanished when the last spot
            went, so the fullest the season ever gets read the same as a season
            nobody had joined. This is the handover line. */}
        {waitingOn === 0 && (
          <p className="mt-3 max-w-prose text-sand">
            {paidCount >= taken
              ? "That is everybody, and everybody has paid. Nothing left to do but wait for the organiser to start the season."
              : "That is every spot gone. The season starts once the last few have paid."}
          </p>
        )}
        <ul className="mt-4 flex flex-wrap gap-2">
          {[...players]
            .sort((a, b) => a.displayName.localeCompare(b.displayName))
            .map((p) => (
              <li
                key={p.id}
                className={`flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm ${
                  p.paid ? "border-leaf text-sand" : "border-edge text-mute"
                }`}
              >
                <Face id={p.id} name={p.displayName} size="sm" />
                {p.displayName}
                {p.id === user.uid && " (you)"}
              </li>
            ))}
        </ul>

        {me && (
          <div className="mt-4">
            {editingName ? (
              <div className="flex flex-wrap items-end gap-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-mute">
                    The name your group knows you by
                  </span>
                  <input
                    className="w-64 rounded-md border border-edge bg-night px-3 py-2 text-sand outline-none focus:border-gold"
                    value={draftName}
                    maxLength={MAX_NAME_LENGTH}
                    autoFocus
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void saveName();
                      if (e.key === "Escape") setEditingName(false);
                    }}
                  />
                </label>
                <button
                  type="button"
                  disabled={savingName}
                  onClick={() => void saveName()}
                  className="rounded-md bg-fire px-4 py-2 text-sm font-semibold text-night transition hover:bg-gold disabled:opacity-60"
                >
                  {savingName ? "Saving…" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingName(false);
                    setNameProblem(null);
                  }}
                  className="rounded-md border border-edge px-4 py-2 text-sm text-mute transition hover:border-gold hover:text-sand"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraftName(me.displayName);
                  setNameProblem(null);
                  setEditingName(true);
                }}
                className="text-sm text-mute underline transition hover:text-sand"
              >
                Change my name
              </button>
            )}
            {nameProblem && (
              <p role="alert" className="mt-2 text-sm text-fire">
                {nameProblem}
              </p>
            )}
          </div>
        )}
      </section>

      <section className="mt-8 rounded-md border border-edge bg-night-2 p-4">
        <h2 className="text-xl text-gold">What happens on the island</h2>
        <ul className="mt-2 max-w-prose space-y-2 text-sm text-mute">
          <li>A challenge drops to every phone with a deadline. You do it wherever you are.</li>
          <li>Photo or video proof, stamped with the time and the place. No gallery uploads.</li>
          <li>You start in one of two tribes. Lose a challenge and your tribe goes to council.</li>
          <li>Win immunity and nobody can vote you out that week.</li>
          <li>Everyone else schemes in private chats until council night.</li>
          <li>Secret votes, revealed one at a time. A torch goes out.</li>
          <li>Voted off is not over: Exile Island keeps you playing, and one of you fights back in.</li>
        </ul>
        <p className="mt-3 text-sm">
          <Link href={`/season/${seasonId}/guide`} className="text-gold underline hover:text-sand">
            Hear Finn explain it again
          </Link>
        </p>
      </section>

      <p className="mt-8 text-sm text-mute">
        Nobody leaves the lounge until the organiser calls it. Turn on notifications now and your
        phone will tell you when a challenge drops and when council opens.
      </p>
      <div className="mt-3">
        <NotifyButton uid={user.uid} />
        {me && <LoungeCamera name={me.displayName} />}
      </div>
    </Shell>
  );
}

/** The lounge's handover once the season is under way: where the tribes are up to. */
function IslandOpen({
  seasonId,
  stage,
  me,
}: {
  seasonId: string;
  stage: SplitStage | undefined;
  me: Player | null;
}) {
  const waiting = me && !me.tribeId && me.role !== "offsider";
  const words =
    stage === "digging"
      ? { title: "The season has started", body: "There's a shell on the beach with your name on it. Dig it up to find your tribe.", link: "Go to the beach" }
      : stage === "captains"
      ? { title: "The season has started", body: "The first challenge decides the two tribe captains. Then they pick their teams, live.", link: "Go to the tribes" }
      : stage === "picking"
        ? { title: "The captains are picking", body: "Every pick lands on every phone as it happens.", link: "Watch the pick" }
        : stage === "convener"
          ? { title: "The season has started", body: "The organiser is putting the tribes together. Everybody sees them at the same moment.", link: "Go to the tribes" }
          : waiting
            ? { title: "The tribes are set", body: "You are not in one yet. Once you have paid, the organiser can bring you onto the island, up to the first council.", link: "See the tribes" }
            : { title: "The tribes are set", body: "The island is open.", link: me?.tribeId ? "See your tribe" : "See the tribes" };
  return (
    <section className="mt-8 rounded-md border border-gold bg-night-2 p-4">
      <h2 className="text-2xl text-gold">{words.title}</h2>
      <p className="mt-1 max-w-prose text-sm text-mute">{words.body}</p>
      <Link
        href={`/season/${seasonId}/tribes`}
        className="mt-4 inline-block rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition hover:bg-gold"
      >
        {words.link}
      </Link>
    </section>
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
