"use client";

/**
 * The season organiser's screen between launching a season and starting it.
 *
 * Who they want, who has taken a spot, who has paid, and who helps run it. It is
 * the screen they will leave open on a Tuesday night while people trickle in, so
 * everything on it is live. The invites themselves are in InvitePanels.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  MAX_NAME_LENGTH,
  MAX_OFFSIDERS,
  canChangeRole,
  doorState,
  renameCheck,
  offsiders,
  summarisePlan,
  takenSeats,
  waitingToComeIn,
  openPlace,
  tribesSet,
  timeLeft,
  type Season,
  type SeasonRole,
  type HandPicked,
  type Invite,
  type Player,
  type Standby,
} from "@/modules/game-core";
import { useUser } from "@/lib/firebase/auth";
import {
  changePlayerRole,
  renamePlayer,
  watchHandPicked,
  watchInvite,
  watchSeason,
  watchStandby,
  watchPlayers,
} from "@/lib/firebase/seasons";
import { SignInPanel } from "@/components/account/SignInPanel";
import { bringIn, runTheDoor } from "@/app/season/[id]/roster/actions";
import { StartSeasonPanel } from "@/components/tribes/StartSeasonPanel";
import { GroupLinkPanel, HandPickedPanel, SpotsPanel, StandbyPanel, type Move } from "./InvitePanels";
import { useNow } from "./useNow";
import { NextThingCard } from "./NextThingCard";

/** The browser's origin, without a hydration mismatch and without an effect. */
function useOrigin(): string {
  return useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
}

const STATUS_WORDS: Partial<Record<Player["status"], string>> = {
  invited: "Not paid",
  paid: "Paid",
  in: "Still in",
  withdrawn: "Ran out of time to pay",
  evacuated: "Evacuated",
};

const ROLE_WORDS: Record<SeasonRole, string> = {
  organiser: "Season organiser",
  offsider: "Offsider",
  player: "Player",
};

export function RosterScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const origin = useOrigin();
  const [season, setSeason] = useState<Season | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [handPicked, setHandPicked] = useState<HandPicked[]>([]);
  const [standby, setStandby] = useState<Standby[]>([]);
  const now = useNow();
  const [moving, setMoving] = useState(false);
  const [refused, setRefused] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [arrived, setArrived] = useState<string | null>(null);
  const [bringing, setBringing] = useState<string | null>(null);

  async function admitNow(p: Player, replacing?: Player) {
    if (!user) return;
    setProblem(null);
    setArrived(null);
    setBringing(p.id);
    try {
      const answer = await bringIn(await user.getIdToken(), seasonId, p.id, replacing?.id);
      if (answer.ok) setArrived(answer.message);
      else setProblem(answer.message);
    } finally {
      setBringing(null);
    }
  }

  const move: Move = async (m) => {
    if (!user || moving) return false;
    setProblem(null);
    setArrived(null);
    setMoving(true);
    try {
      const answer = await runTheDoor(await user.getIdToken(), seasonId, m);
      if (answer.ok) setArrived(answer.message);
      else setProblem(answer.message);
      return answer.ok;
    } catch {
      setProblem("That did not go through. Have another go.");
      return false;
    } finally {
      setMoving(false);
    }
  };

  // Which row is being renamed, and what has been typed into it. Seeded on the
  // tap rather than in an effect, so the live watcher cannot overwrite it.
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  useEffect(() => watchSeason(seasonId, setSeason, () => setRefused(true)), [seasonId]);
  useEffect(() => watchPlayers(seasonId, setPlayers, () => setRefused(true)), [seasonId]);
  useEffect(() => {
    if (!season?.inviteCode) return;
    return watchInvite(season.inviteCode, setInvite, () => setRefused(true));
  }, [season?.inviteCode]);

  const runs =
    user !== null &&
    (season?.organiserId === user.uid || players.some((p) => p.id === user.uid && p.role === "offsider"));
  // Only whoever runs the season may read these, so do not ask until we know.
  // A refusal here empties the panel and leaves the rest of the screen alone.
  useEffect(() => {
    if (!runs) return;
    return watchHandPicked(seasonId, setHandPicked, () => setHandPicked([]));
  }, [runs, seasonId]);
  useEffect(() => {
    if (!runs) return;
    return watchStandby(seasonId, setStandby, () => setStandby([]));
  }, [runs, seasonId]);

  if (!configured) {
    return (
      <Shell title="No database behind this build">
        <p className="text-mute">
          The setup screen still works, but a season cannot be saved or shared until the project is
          connected.
        </p>
      </Shell>
    );
  }

  if (loading) return <Shell title="One moment">{null}</Shell>;

  if (!user) {
    return (
      <Shell title="Sign in to see this season">
        <p className="max-w-prose text-mute">
          A season belongs to an account, not a browser. Sign in with the one you launched it on.
        </p>
        <div className="mt-8">
          <SignInPanel onDone={() => undefined} />
        </div>
      </Shell>
    );
  }

  if (refused) {
    return (
      <Shell title="This season is not yours to see">
        <p className="max-w-prose text-mute">
          You do not run this season and you have not taken a spot in it. If somebody sent you a
          link to join, use that instead.
        </p>
        <MySeasonsLink />
      </Shell>
    );
  }

  if (!season) return <Shell title="Finding your season">{null}</Shell>;

  const isOrganiser = user.uid === season.organiserId;
  const paidCount = players.filter((p) => p.paid).length;
  const helpersLeft = MAX_OFFSIDERS - offsiders(players).length;
  const iAmPlaying = players.some((p) => p.id === user.uid && p.status !== "withdrawn");

  const changeRole = async (target: Player, next: SeasonRole) => {
    const allowed = canChangeRole(user.uid, season, target, next, players);
    if (!allowed.ok) {
      setProblem(allowed.message);
      return;
    }
    setProblem(null);
    await changePlayerRole(seasonId, target.id, next);
  };

  const saveName = async (target: Player) => {
    const check = renameCheck(players, target.id, draftName);
    if (!check.ok) {
      setProblem(check.message);
      return;
    }
    setProblem(null);
    await renamePlayer(seasonId, target.id, check.name);
    setRenaming(null);
  };

  return (
    <Shell title={season.setup.name || "Your season"}>
      <p className="max-w-prose text-mute">{summarisePlan(season.plan)}</p>
      <MySeasonsLink />
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <Link href={`/season/${seasonId}/chats`} className="text-gold underline">
          The chats
        </Link>
        <Link href={`/season/${seasonId}/cases`} className="text-gold underline">
          Chat safety cases
        </Link>
        <Link href={`/season/${seasonId}/challenges`} className="text-gold underline">
          Challenges
        </Link>
        <Link href={`/season/${seasonId}/bunker`} className="text-gold underline">
          The bunker
        </Link>
        <Link href={`/season/${seasonId}/exile`} className="text-gold underline">
          Exile Island
        </Link>
        <Link href={`/season/${seasonId}/finale`} className="text-gold underline">
          The finale
        </Link>
      </p>

      {/* A trial game runs one thing after the next, not on the calendar. */}
      {season.status !== "inviting" && season.status !== "draft" &&
      (isOrganiser || players.some((p) => p.id === user.uid && p.role === "offsider")) ? (
        <NextThingCard seasonId={seasonId} user={user} seasonVersion={season.updatedAt} />
      ) : null}

      {/* Stuck to the top, because the button that caused it can be a long way down. */}
      {(problem || arrived) && (
        <p
          role={problem ? "alert" : "status"}
          className={`sticky top-16 z-10 mt-4 rounded-md border bg-night px-4 py-3 text-sm text-sand ${
            problem ? "border-fire" : "border-leaf"
          }`}
        >
          {problem ?? arrived}
          <button
            type="button"
            onClick={() => {
              setProblem(null);
              setArrived(null);
            }}
            className="ml-3 text-gold underline"
          >
            OK
          </button>
        </p>
      )}

      {runs && invite && now > 0 && (
        <>
          <SpotsPanel
            door={invite}
            taken={takenSeats(players)}
            paid={paidCount}
            now={now}
            busy={moving}
            move={move}
          />
          {doorState(invite, now) !== "under-way" && (
            <HandPickedPanel door={invite} picked={handPicked} origin={origin} now={now} busy={moving} move={move} />
          )}
          <GroupLinkPanel
            door={invite}
            waitingOn={handPicked.filter((h) => h.status === "waiting").length}
            origin={origin}
            now={now}
            isOrganiser={isOrganiser}
            iAmPlaying={iAmPlaying}
            helpersLeft={helpersLeft}
            busy={moving}
            move={move}
          />
          <StandbyPanel standby={standby} now={now} />
        </>
      )}
      {runs && !season.inviteCode && <p className="mt-6 text-sand-2">This season has no invite link yet.</p>}

      <section className="mt-8">
        <h2 className="text-2xl text-gold">Who&rsquo;s in</h2>
        {isOrganiser && (
          <p className="mt-1 text-sm text-mute">
            {helpersLeft > 0
              ? `You can bring in ${helpersLeft} more ${helpersLeft === 1 ? "offsider" : "offsiders"} to help with the people.`
              : `You have ${MAX_OFFSIDERS} offsiders, which is the limit.`}
          </p>
        )}
        {players.length === 0 ? (
          <p className="mt-2 max-w-prose text-mute">
            Nobody yet. They appear here as they take a spot.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-edge rounded-md border border-edge">
            {[...players]
              .sort((a, b) => a.displayName.localeCompare(b.displayName))
              .map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  {renaming === p.id ? (
                    <input
                      className="min-w-0 flex-1 rounded-md border border-gold bg-night px-2 py-1 text-sand outline-none"
                      value={draftName}
                      maxLength={MAX_NAME_LENGTH}
                      autoFocus
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void saveName(p);
                        if (e.key === "Escape") setRenaming(null);
                      }}
                    />
                  ) : (
                    <span className="min-w-0 basis-full truncate sm:flex-1 sm:basis-0 text-sand">
                      {p.displayName}
                      {p.id === user.uid && <span className="text-mute"> (you)</span>}
                    </span>
                  )}
                  <span className="text-xs uppercase tracking-wide text-mute">
                    {ROLE_WORDS[p.role]}
                  </span>
                  <span className={`text-sm ${p.paid ? "text-leaf" : "text-sand-2"}`}>
                    {STATUS_WORDS[p.status] ?? p.status}
                    {p.status === "invited" && p.payBy && now > 0 && (
                      <span className="tabular-nums text-mute">
                        {" · "}
                        {Date.parse(p.payBy) > now ? `${timeLeft(p.payBy, now)} to pay` : "time is up"}
                      </span>
                    )}
                  </span>
                  {(isOrganiser || p.id === user.uid) &&
                    (renaming === p.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void saveName(p)}
                          className="rounded-md border border-gold px-3 py-1 text-xs text-sand transition hover:bg-gold hover:text-night"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenaming(null)}
                          className="rounded-md border border-edge px-3 py-1 text-xs text-mute transition hover:border-gold hover:text-sand"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftName(p.displayName);
                          setProblem(null);
                          setRenaming(p.id);
                        }}
                        className="rounded-md border border-edge px-3 py-1 text-xs text-mute transition hover:border-gold hover:text-sand"
                      >
                        Rename
                      </button>
                    ))}
                  {isOrganiser && !p.paid && p.status === "invited" && (
                    <>
                      <button
                        type="button"
                        disabled={moving}
                        onClick={() => void move({ do: "paid", playerId: p.id })}
                        className="rounded-md border border-edge px-3 py-1 text-xs text-mute transition hover:border-gold hover:text-sand disabled:opacity-40"
                      >
                        Mark paid
                      </button>
                      {p.payBy && (
                        <button
                          type="button"
                          disabled={moving}
                          onClick={() => void move({ do: "more-time-to-pay", playerId: p.id })}
                          className="rounded-md border border-edge px-3 py-1 text-xs text-mute transition hover:border-gold hover:text-sand disabled:opacity-40"
                        >
                          More time
                        </button>
                      )}
                    </>
                  )}
                  {isOrganiser && season.status === "running" && tribesSet(season) && p.paid && waitingToComeIn(p) && (
                    // A late joiner or a replacement, up to the first council.
                    // The server holds the cut-off: no clock is read here.
                    <>
                      <button
                        type="button"
                        disabled={bringing !== null}
                        onClick={() => void admitNow(p)}
                        className="rounded-md border border-gold px-3 py-1 text-xs text-sand transition hover:bg-gold hover:text-night disabled:opacity-40"
                      >
                        Bring onto the island
                      </button>
                      {players.filter(openPlace).map((gone) => (
                        <button
                          key={gone.id}
                          type="button"
                          disabled={bringing !== null}
                          onClick={() => void admitNow(p, gone)}
                          className="rounded-md border border-edge px-3 py-1 text-xs text-mute transition hover:border-gold hover:text-sand disabled:opacity-40"
                        >
                          Take {gone.displayName}&rsquo;s place
                        </button>
                      ))}
                    </>
                  )}
                  {isOrganiser && p.id !== season.organiserId && p.status !== "withdrawn" && (
                    <button
                      type="button"
                      onClick={() =>
                        changeRole(p, p.role === "offsider" ? "player" : "offsider")
                      }
                      disabled={p.role !== "offsider" && helpersLeft <= 0}
                      className="rounded-md border border-edge px-3 py-1 text-xs text-mute transition hover:border-gold hover:text-sand disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {p.role === "offsider" ? "Step down" : "Make offsider"}
                    </button>
                  )}
                </li>
              ))}
          </ul>
        )}
      </section>

      <section className="mt-8 rounded-md border border-edge bg-night-2 p-4">
        <h2 className="text-xl text-gold">
          {season.status === "inviting" || season.status === "draft" ? "Start the season" : "The tribes"}
        </h2>
        <div className="mt-2">
          {isOrganiser || players.some((p) => p.id === user.uid && p.role === "offsider") || season.status !== "inviting" ? (
            <StartSeasonPanel season={season} players={players} user={user} />
          ) : (
            <p className="max-w-prose text-sm text-mute">The organiser starts the season when everybody is in.</p>
          )}
        </div>
      </section>
    </Shell>
  );
}

function MySeasonsLink() {
  return (
    <p className="mt-4 text-sm text-mute">
      <Link href="/seasons" className="text-gold underline">
        All my seasons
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
