"use client";

/**
 * The season organiser's screen between launching a season and starting it.
 *
 * One link, who has taken a spot, who has paid, and who helps run it. The link
 * carries the authority: the organiser picks what it grants, copies it once
 * and sends it to the group. It is the screen they will leave open on a
 * Tuesday night while people trickle in, so everything on it is live.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  MAX_NAME_LENGTH,
  MAX_OFFSIDERS,
  canChangeRole,
  renameCheck,
  offsiders,
  inviteLink,
  remainingSeats,
  rosterFromPlayers,
  summarisePlan,
  takenSeats,
  waitingToComeIn,
  openPlace,
  tribesSet,
  type Season,
  type SeasonRole,
  type Invite,
  type Player,
} from "@/modules/game-core";
import { useUser } from "@/lib/firebase/auth";
import {
  changePlayerRole,
  markPlayerPaid,
  renamePlayer,
  setInviteClosed,
  setInviteRole,
  watchSeason,
  watchInviteForSeason,
  watchPlayers,
} from "@/lib/firebase/seasons";
import { SignInPanel } from "@/components/account/SignInPanel";
import { bringIn } from "@/app/season/[id]/roster/actions";
import { StartSeasonPanel } from "@/components/tribes/StartSeasonPanel";
import { FillBar } from "./FillBar";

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
  withdrawn: "Withdrew",
  evacuated: "Evacuated",
};

const ROLE_WORDS: Record<SeasonRole, string> = {
  organiser: "Season organiser",
  offsider: "Offsider",
  player: "Player",
};

const LINK_ROLES: { id: SeasonRole; name: string; blurb: string }[] = [
  { id: "player", name: "Player", blurb: "Plays the season. What almost everybody gets." },
  {
    id: "offsider",
    name: "Offsider",
    blurb: "Helps you with the people: who is in, who is out, who does what. Two, no more.",
  },
];

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }}
      className="shrink-0 rounded-md bg-fire px-4 py-2 font-semibold text-night transition hover:bg-gold"
    >
      {copied ? "Copied" : label}
    </button>
  );
}

export function RosterScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const origin = useOrigin();
  const [season, setSeason] = useState<Season | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [invite, setInvite] = useState<Invite | null>(null);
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
  // Which row is being renamed, and what has been typed into it. Seeded on the
  // tap rather than in an effect, so the live watcher cannot overwrite it.
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  useEffect(() => watchSeason(seasonId, setSeason, () => setRefused(true)), [seasonId]);
  useEffect(() => watchPlayers(seasonId, setPlayers, () => setRefused(true)), [seasonId]);
  useEffect(() => {
    if (!season?.inviteCode) return;
    return watchInviteForSeason(season.inviteCode, setInvite, () => setRefused(true));
  }, [season?.inviteCode]);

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
  const roster = rosterFromPlayers(players);
  const seatsLeft = invite ? remainingSeats(invite, roster) : season.setup.playerCount - roster.taken;
  const link = invite && origin ? inviteLink(origin, invite.code) : "";
  const paidCount = players.filter((p) => p.paid).length;
  const helpersLeft = MAX_OFFSIDERS - offsiders(players).length;
  const iAmPlaying = players.some((p) => p.id === user.uid);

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
      </p>

      <section className="mt-8 rounded-md border border-edge bg-night-2 p-4">
        <h2 className="text-2xl text-gold">The invite</h2>
        <p className="mt-1 max-w-prose text-sm text-mute">
          Send this to your group. Whoever opens it signs in as themselves and takes a spot.
          {season.setup.paymentMode === "pay-as-you-play"
            ? " Each player pays their own $5 as they join."
            : " You have covered the season in one payment, so nobody is asked for money."}
        </p>

        {invite ? (
          <>
            {isOrganiser && (
              <div className="mt-4">
                <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-mute">
                  The link gives access as
                </span>
                <div className="flex flex-wrap gap-2">
                  {LINK_ROLES.map((r) => {
                    const blockedHelper = r.id === "offsider" && helpersLeft <= 0;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        disabled={blockedHelper}
                        onClick={() => setInviteRole(invite.code, r.id)}
                        aria-pressed={invite.role === r.id}
                        className={`max-w-xs rounded-md border p-3 text-left transition ${
                          invite.role === r.id
                            ? "border-gold bg-night"
                            : "border-edge bg-night hover:border-mute"
                        } ${blockedHelper ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                      >
                        <span className="font-semibold text-sand">{r.name}</span>
                        <p className="mt-1 text-[13px] leading-snug text-mute">{r.blurb}</p>
                      </button>
                    );
                  })}
                </div>
                {invite.role === "offsider" && (
                  <p className="mt-2 text-sm text-sand-2">
                    Careful: anybody who opens this link now arrives as an offsider and can move
                    people in and out. Switch it back to Player once yours is in.
                  </p>
                )}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              {/* Mono, not the display font. This is the one string in the app
                  somebody has to read off a screen and type into a phone, and
                  Rubik Dirt knocks chunks out of its glyphs: 8 reads as B and 5
                  reads as S, and all four are in the code alphabet. */}
              <span className="font-mono text-4xl font-bold tracking-[0.25em] text-sand">
                {invite.code}
              </span>
              <CopyButton value={invite.code} label="Copy code" />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-md border border-edge bg-night px-3 py-2 text-sm text-mute">
                {link || `${"…"}/join/${invite.code}`}
              </code>
              {link && <CopyButton value={link} label="Copy link" />}
            </div>

            <p className="mt-3 text-sm text-mute">
              <strong className="text-gold">{takenSeats(players)}</strong> of {invite.capacity}{" "}
              spots gone
              {seatsLeft > 0 ? (
                <>
                  {" · "}
                  <strong className="text-gold">{seatsLeft}</strong> left
                </>
              ) : (
                " · the season is full"
              )}
              {" · "}
              <strong className="text-gold">{paidCount}</strong> paid
            </p>
            <FillBar
              taken={takenSeats(players)}
              paid={paidCount}
              capacity={invite.capacity}
            />

            {isOrganiser && (
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setInviteClosed(invite.code, !invite.closed)}
                  className="rounded-md border border-edge px-4 py-2 text-sm text-sand transition hover:border-gold"
                >
                  {invite.closed ? "Open the invite back up" : "Close the invite"}
                </button>
                {!iAmPlaying && (
                  <Link
                    href={`/join/${invite.code}`}
                    className="rounded-md border border-edge px-4 py-2 text-sm text-mute transition hover:border-gold hover:text-sand"
                  >
                    Take a spot and play too
                  </Link>
                )}
              </div>
            )}
            {invite.closed && (
              <p className="mt-2 text-sm text-sand-2">
                Closed. Nobody new can join until you open it again.
              </p>
            )}
          </>
        ) : (
          <p className="mt-3 text-sand-2">This season has no invite link yet.</p>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-2xl text-gold">Who&rsquo;s in</h2>
        {isOrganiser && (
          <p className="mt-1 text-sm text-mute">
            {helpersLeft > 0
              ? `You can bring in ${helpersLeft} more ${helpersLeft === 1 ? "offsider" : "offsiders"} to help with the people.`
              : `You have ${MAX_OFFSIDERS} offsiders, which is the limit.`}
          </p>
        )}
        {problem && (
          <p role="alert" className="mt-2 text-sm text-fire">
            {problem}
          </p>
        )}
        {arrived && <p className="mt-2 text-sm text-leaf">{arrived}</p>}

        {players.length === 0 ? (
          <p className="mt-2 max-w-prose text-mute">
            Nobody yet. Send the link and they will appear here as they take a spot.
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
                    <span className="min-w-0 flex-1 truncate text-sand">
                      {p.displayName}
                      {p.id === user.uid && <span className="text-mute"> (you)</span>}
                    </span>
                  )}
                  <span className="text-xs uppercase tracking-wide text-mute">
                    {ROLE_WORDS[p.role]}
                  </span>
                  <span className={`text-sm ${p.paid ? "text-leaf" : "text-sand-2"}`}>
                    {STATUS_WORDS[p.status] ?? p.status}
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
                  {isOrganiser && !p.paid && (
                    <button
                      type="button"
                      onClick={() => markPlayerPaid(seasonId, p.id)}
                      className="rounded-md border border-edge px-3 py-1 text-xs text-mute transition hover:border-gold hover:text-sand"
                    >
                      Mark paid
                    </button>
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
                  {isOrganiser && p.id !== season.organiserId && (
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
