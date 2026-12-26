"use client";

/**
 * The tribes: where the season goes the moment the organiser starts it.
 *
 * Everything here is live. By challenge, every phone watches the captains pick
 * one player at a time; when the organiser picks, the players wait and see it
 * all at once; random and balanced splits land straight on the reveal. The
 * rules are game core's and the writes are the server's: this screen only
 * shows the season and sends taps.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { playerSide, roomId } from "@/modules/messaging";
import type { User } from "firebase/auth";
import {
  bandanaName,
  placementProblem,
  splitPool,
  tribeOf,
  whoseTurn,
  type Player,
  type Season,
  type Tribe,
} from "@/modules/game-core";
import { getDuty, getHost, safeHostLine, writtenLine } from "@/modules/host";
import { useUser } from "@/lib/firebase/auth";
import { watchMyPlayer, watchPlayers, watchSeason, watchSeasonTribes } from "@/lib/firebase/seasons";
import { TribeChatButton } from "@/components/chat/TribeChatButton";
import { useNow } from "@/components/roster/useNow";
import { HostAvatar } from "@/components/setup/HostAvatar";
import { nameCaptains, pickPlayer, placeTeams } from "@/app/season/[id]/tribes/actions";
import { DigScreen } from "./DigScreen";
import { StartSeasonPanel } from "./StartSeasonPanel";
import { Bandana, TribeCard } from "./parts";

export function TribesScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const [season, setSeason] = useState<Season | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [tribes, setTribes] = useState<Tribe[]>([]);
  const [me, setMe] = useState<Player | null>(null);
  const [refused, setRefused] = useState(false);
  /** They were on this screen while everybody dug, and have not moved on from it. */
  const [atTheDig, setAtTheDig] = useState(false);

  useEffect(
    () =>
      watchSeason(
        seasonId,
        (s) => {
          setSeason(s);
          if (s?.split?.stage === "digging") setAtTheDig(true);
        },
        () => setRefused(true),
      ),
    [seasonId],
  );
  useEffect(() => watchPlayers(seasonId, setPlayers), [seasonId]);
  useEffect(() => watchSeasonTribes(seasonId, setTribes), [seasonId]);
  useEffect(() => {
    if (!user) return;
    return watchMyPlayer(seasonId, user.uid, setMe);
  }, [seasonId, user]);

  if (!configured) return <Shell title="No database behind this build">{null}</Shell>;
  if (loading || (!season && !refused)) return <Shell title="One moment">{null}</Shell>;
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

  const runs = season.organiserId === user.uid || me?.role === "offsider";
  const split = season.split;
  const name = season.setup.name || "Your season";

  if (season.status === "inviting" || season.status === "draft") {
    return (
      <Shell kicker={name} title="The tribes">
        <p className="max-w-prose text-mute">
          Nobody is in a tribe yet. The tribes are split the moment the organiser starts the season.
        </p>
        <div className="mt-6">
          {runs ? (
            <StartSeasonPanel season={season} players={players} user={user} />
          ) : (
            <Link href={`/season/${seasonId}/departure-lounge`} className="text-gold underline hover:text-sand">
              Back to the departure lounge
            </Link>
          )}
        </div>
      </Shell>
    );
  }

  if (split?.stage === "digging" || atTheDig) {
    const placed = tribes.some((t) => t.memberIds.includes(user.uid));
    return (
      <Shell kicker={name} title="Shell Dig">
        {players.length === 0 || (split?.stage === "revealed" && me && me.role !== "offsider" && !placed) ? (
          <p className="text-mute">One moment…</p>
        ) : (
          <DigScreen season={season} players={players} tribes={tribes} user={user} runs={runs} onDone={() => setAtTheDig(false)} />
        )}
      </Shell>
    );
  }

  if (split?.stage === "captains") {
    return (
      <Shell kicker={name} title="Who are the captains?">
        {runs ? (
          <CaptainChooser season={season} players={players} user={user} />
        ) : (
          <p className="max-w-prose text-mute">
            The first challenge decides the two tribe captains. As soon as they are named, they pick
            their teams one player at a time, and you can watch every pick land right here.
          </p>
        )}
      </Shell>
    );
  }

  if (split?.stage === "picking") {
    return (
      <Shell kicker={name} title="The captains are picking">
        <PickBoard season={season} players={players} tribes={tribes} user={user} runs={runs} />
      </Shell>
    );
  }

  if (split?.stage === "convener") {
    return (
      <Shell kicker={name} title={runs ? "Put the teams together" : "The teams are being put together"}>
        {runs ? (
          <ConvenerBoard season={season} players={players} tribes={tribes} user={user} />
        ) : (
          <p className="max-w-prose text-mute">
            The organiser is putting the two tribes together. Everybody finds out at the same moment,
            on this screen.
          </p>
        )}
      </Shell>
    );
  }

  return <TribeReveal season={season} players={players} tribes={tribes} meId={user.uid} />;
}

/** The first challenge's top two, named by whoever runs the season. The winner picks first. */
function CaptainChooser({ season, players, user }: { season: Season; players: Player[]; user: User }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const pool = splitPool(players);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.displayName ?? "";

  const toggle = (id: string) =>
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < 2 ? [...c, id] : c));

  const send = async () => {
    setProblem(null);
    setSending(true);
    try {
      const answer = await nameCaptains(await user.getIdToken(), season.id, chosen);
      if (!answer.ok) setProblem(answer.message);
    } catch {
      setProblem("That did not go through. Try again in a moment.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <p className="max-w-prose text-mute">
        Run a quick first challenge, then tap the top two here, the winner first. Each leads a
        tribe, and the winner makes the first pick.
      </p>
      <ul className="mt-5 flex flex-wrap gap-2">
        {pool.map((p) => {
          const at = chosen.indexOf(p.id);
          return (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={at >= 0}
                onClick={() => toggle(p.id)}
                className={`rounded-full border px-4 py-2 text-sm transition ${
                  at >= 0 ? "border-gold bg-gold text-night" : "border-edge text-sand hover:border-gold"
                }`}
              >
                {at === 0 ? "1st · " : at === 1 ? "2nd · " : ""}
                {p.displayName}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-sm text-sand">
        {chosen.length === 0
          ? "Tap the winner first."
          : chosen.length === 1
            ? `${nameOf(chosen[0])} won. Now tap who came second.`
            : `${nameOf(chosen[0])} picks first, then ${nameOf(chosen[1])}.`}
      </p>
      <button
        type="button"
        disabled={chosen.length !== 2 || sending}
        onClick={() => void send()}
        className="mt-4 rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition hover:bg-gold disabled:cursor-not-allowed disabled:opacity-50"
      >
        {sending ? "Naming them…" : "These two are the captains"}
      </button>
      {problem && (
        <p role="alert" className="mt-2 text-sm text-fire">
          {problem}
        </p>
      )}
    </div>
  );
}

/** Both tribes filling up, whose pick it is, and who is left. */
function PickBoard({
  season,
  players,
  tribes,
  user,
  runs,
}: {
  season: Season;
  players: Player[];
  tribes: Tribe[];
  user: User;
  runs: boolean;
}) {
  const [sending, setSending] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const turn = whoseTurn(season, tribes);
  const pool = splitPool(players);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.displayName ?? "Somebody";
  const myTurn = turn?.captainId === user.uid;
  const canPick = Boolean(turn) && (myTurn || runs);
  const picks = season.split?.picks ?? [];
  const last = picks[picks.length - 1];
  const lastTribe = last && tribes.find((t) => t.id === last.tribeId);

  const pick = async (playerId: string) => {
    setProblem(null);
    setSending(playerId);
    try {
      const answer = await pickPlayer(await user.getIdToken(), season.id, playerId);
      if (!answer.ok) setProblem(answer.message);
    } catch {
      setProblem("That pick did not go through. Try again.");
    } finally {
      setSending(null);
    }
  };

  return (
    <div>
      {turn && (
        <div
          className={`rounded-md border p-4 ${myTurn ? "border-gold bg-night-2" : "border-edge"}`}
          aria-live="polite"
        >
          <p className="flex items-center gap-3 text-xl text-sand">
            <Bandana colour={turn.tribe.colour} />
            {myTurn ? `Your pick. Tap a player for ${turn.tribe.name}.` : `${nameOf(turn.captainId)} is picking for ${turn.tribe.name}.`}
          </p>
          {!myTurn && runs && (
            <p className="mt-1 text-sm text-mute">
              If {nameOf(turn.captainId)} has gone quiet, you can tap a player to pick for them.
            </p>
          )}
          {last && lastTribe && (
            <p className="mt-2 text-sm text-mute">
              Last pick: {nameOf(last.playerId)} to {lastTribe.name}.
            </p>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {tribes.map((t) => (
          <TribeCard
            key={t.id}
            tribe={t}
            players={players}
            meId={user.uid}
            captainId={season.split?.captainIds?.find((c) => t.memberIds.includes(c))}
            highlight={turn?.tribe.id === t.id}
          />
        ))}
      </div>

      <section className="mt-8">
        <h2 className="text-2xl text-gold">Still to be picked ({pool.length})</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {pool.map((p) =>
            canPick ? (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={sending !== null}
                  onClick={() => void pick(p.id)}
                  className="rounded-full border border-gold px-4 py-2 text-sm text-sand transition hover:bg-gold hover:text-night disabled:opacity-50"
                >
                  {sending === p.id ? "Picking…" : p.displayName}
                </button>
              </li>
            ) : (
              <li
                key={p.id}
                className={`rounded-full border border-edge px-4 py-2 text-sm ${p.id === user.uid ? "text-gold" : "text-sand"}`}
              >
                {p.displayName}
                {p.id === user.uid && " (you)"}
              </li>
            ),
          )}
        </ul>
      </section>
      {problem && (
        <p role="alert" className="mt-3 text-sm text-fire">
          {problem}
        </p>
      )}
    </div>
  );
}

/**
 * The organiser places everybody, then reveals it in one go. The working
 * arrangement stays on this screen and nowhere else, so nobody can peek.
 */
function ConvenerBoard({
  season,
  players,
  tribes,
  user,
}: {
  season: Season;
  players: Player[];
  tribes: Tribe[];
  user: User;
}) {
  const [placements, setPlacements] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const pool = splitPool(players);
  // Somebody placed and then brought in elsewhere drops out of the arrangement.
  const live = Object.fromEntries(Object.entries(placements).filter(([id]) => pool.some((p) => p.id === id)));
  const blocker = placementProblem(pool, tribes, live);
  const count = (tribeId: string) => Object.values(live).filter((t) => t === tribeId).length;

  const send = async () => {
    setProblem(null);
    setSending(true);
    try {
      const answer = await placeTeams(await user.getIdToken(), season.id, live);
      if (!answer.ok) setProblem(answer.message);
    } catch {
      setProblem("That did not go through. Try again in a moment.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <p className="max-w-prose text-mute">
        Tap a tribe for each player. Nobody sees anything until you reveal it, and then everybody
        sees it at once.
      </p>
      <p className="mt-3 flex flex-wrap gap-4 text-sand">
        {tribes.map((t) => (
          <span key={t.id} className="flex items-center gap-2">
            <Bandana colour={t.colour} /> {t.name}: <strong className="text-gold">{count(t.id)}</strong>
          </span>
        ))}
      </p>
      <ul className="mt-5 divide-y divide-edge rounded-md border border-edge">
        {pool.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
            <span className="mr-auto text-sand">{p.displayName}</span>
            {tribes.map((t) => {
              const on = live[p.id] === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPlacements((c) => ({ ...c, [p.id]: t.id }))}
                  className={`rounded-md border px-3 py-1 text-sm transition ${
                    on ? "text-night" : "border-edge text-mute hover:text-sand"
                  }`}
                  style={on ? { backgroundColor: t.colour, borderColor: t.colour } : undefined}
                >
                  {t.name}
                </button>
              );
            })}
          </li>
        ))}
      </ul>
      {blocker && <p className="mt-3 text-sm text-sand">{blocker}</p>}
      <button
        type="button"
        disabled={Boolean(blocker) || sending}
        onClick={() => void send()}
        className="mt-4 rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition hover:bg-gold disabled:cursor-not-allowed disabled:opacity-50"
      >
        {sending ? "Revealing…" : "Reveal the tribes"}
      </button>
      {problem && (
        <p role="alert" className="mt-2 text-sm text-fire">
          {problem}
        </p>
      )}
    </div>
  );
}

/** Which tribe you are in: its name, its bandana, who else is in it, and the host saying so. */
function TribeReveal({
  season,
  players,
  tribes,
  meId,
}: {
  season: Season;
  players: Player[];
  tribes: Tribe[];
  meId: string;
}) {
  const host = getHost(season.setup.hostId ?? "");
  // The server says the line once at the reveal and keeps it on the season.
  // Until it lands, the host's own written line, through the same guardrails.
  // After the merge there is one tribe to talk about, and it is not that one.
  const duty = season.merged ? "merge" : "tribes-revealed";
  const line =
    (season.merged ? undefined : season.split?.hostLine) ??
    safeHostLine(writtenLine(host, duty, `${season.id}:${duty}`), getDuty(duty)?.fallback ?? "").line;
  const mine = tribeOf(tribes, meId);
  const me = players.find((p) => p.id === meId);
  // A torch that is out takes the tribe chat with it.
  const playing = me !== undefined && playerSide(me) === "in-play";
  const now = useNow();
  const firstOpens = Date.parse(season.plan?.periods[0]?.challenges[0]?.opensAt ?? "");
  // The two starting tribes are history once they have merged.
  const others = tribes.filter((t) => t.id !== mine?.id && !t.exile && (season.merged ? t.merged : true));
  const exile = tribes.filter((t) => t.exile && t.id !== mine?.id);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 lg:px-8">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-mute">
        {season.setup.name || "Your season"}
      </p>
      {mine ? (
        <>
          <h1 className="text-4xl text-sand sm:text-5xl">You&rsquo;re in {mine.name}</h1>
          <p className="mt-4 flex items-center gap-4 text-lg text-sand">
            <Bandana colour={mine.colour} size="lg" />
            {bandanaName(mine.colour) ? `Your bandana is ${bandanaName(mine.colour)}.` : "Your bandana."} That is your side now.
          </p>
        </>
      ) : (
        <h1 className="text-4xl text-sand sm:text-5xl">The tribes are set</h1>
      )}

      <figure className="mt-8 flex items-start gap-4 rounded-md border border-edge bg-night-2 p-4">
        <HostAvatar hostId={host.id} name={host.name} />
        <div>
          <blockquote className="text-lg text-sand">{line}</blockquote>
          <figcaption className="mt-1 text-sm text-mute">{host.name}</figcaption>
        </div>
      </figure>

      {mine && (
        <>
          {!mine.exile && playing && (
            <div className="mt-8 max-w-md">
              <TribeChatButton
                href={`/season/${season.id}/chats/${encodeURIComponent(roomId(season.id, "tribe", mine.id))}`}
                colour={mine.colour}
                tribe={mine.name}
                line={now > 0 && firstOpens > now ? "Say hello before the first challenge drops" : undefined}
              />
            </div>
          )}
          <section className="mt-8">
            <h2 className="mb-3 text-2xl text-gold">{season.merged || mine.exile ? "Your tribe" : "Who is in your tribe"}</h2>
            <TribeCard tribe={mine} players={players} meId={meId} />
          </section>
        </>
      )}

      {others.length > 0 && (
        <section className={mine ? "mt-12 border-t-2 border-edge pt-8" : "mt-8"}>
          {mine && (
            <h2 className="mb-3 text-2xl text-gold">
              {mine.exile ? "Still in the game" : "The other tribe"}
            </h2>
          )}
          <div className="space-y-6">
            {others.map((t) => (
              <TribeCard key={t.id} tribe={t} players={players} meId={meId} />
            ))}
          </div>
        </section>
      )}

      {exile.length > 0 && (
        <section className="mt-8">
          <h2 className="text-2xl text-gold">On Exile Island</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {exile.map((t) => (
              <TribeCard key={t.id} tribe={t} players={players} meId={meId} />
            ))}
          </div>
        </section>
      )}

      <p className="mt-8 text-sm">
        <Link href={`/season/${season.id}/chats`} className="text-gold underline hover:text-sand">
          {mine ? "All your chats" : "The chats"}
        </Link>
      </p>
    </div>
  );
}

function Shell({
  title,
  kicker,
  children,
}: {
  title: string;
  kicker?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 lg:px-8">
      {kicker && <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-mute">{kicker}</p>}
      <h1 className="text-4xl text-sand sm:text-5xl">{title}</h1>
      <div className="mt-3">{children}</div>
    </div>
  );
}
