"use client";

/**
 * Tribal council, live, on every player's phone at once.
 *
 * The phone casts its own vote through the server and watches the council
 * document. Everything else, voting closing, each vote being read, the count,
 * the torch, is the server moving that document on the clock. Every phone that
 * is open nudges it along now and then, so nobody has to be in charge, and they
 * all see vote three at the same moment because there is only one copy of it.
 *
 * This screen counts nothing. What it shows is what the document says has been
 * read out, which is all the rules let it read.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { ISLAND_TIME_ZONE, nowMs, type Player, type Season } from "@/modules/game-core";
import { checkBallot, type LiveCouncil } from "@/modules/voting";
import { getHost, hostLines } from "@/modules/host";
import { useUser } from "@/lib/firebase/auth";
import { watchPlayers, watchSeason } from "@/lib/firebase/seasons";
import { watchCouncils } from "@/lib/firebase/councils";
import { castVote, myVote, tickCouncils } from "@/app/season/[id]/council/actions";
import { IdolPlay } from "./IdolPlay";
import { Face } from "@/components/faces/Face";
import { CountList, FlameTally, HostLine, Note, OutTorch, Shell, VoteCard } from "./parts";

/** How often a phone nudges the council along. */
const BEAT = {
  /** Votes are being read, or voting is about to close. */
  busy: 3_000,
  /** Voting is open and a while from closing. */
  voting: 15_000,
  /** Nothing on. */
  idle: 60_000,
};

function timeOf(iso: string): string {
  return new Date(iso).toLocaleString("en-AU", {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ISLAND_TIME_ZONE,
  });
}

/** The council this phone should show: the latest night, the player's own tribe first. */
function pickCouncil(councils: LiveCouncil[], uid: string | undefined): LiveCouncil | null {
  if (councils.length === 0) return null;
  const latest = Math.max(...councils.map((c) => c.council.period));
  const tonight = councils.filter((c) => c.council.period === latest);
  return tonight.find((c) => uid && c.council.voterIds.includes(uid)) ?? tonight[0];
}

function beatFor(council: LiveCouncil | null, clock: number | null): number {
  if (!council || clock === null) return BEAT.idle;
  const status = council.council.status;
  if (status !== "open" && status !== "revote") return BEAT.idle;
  if (council.reveal) return BEAT.busy;
  return Date.parse(council.closesAt) - clock < BEAT.voting ? BEAT.busy : BEAT.voting;
}

export function LiveCouncilScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const [season, setSeason] = useState<Season | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [councils, setCouncils] = useState<LiveCouncil[]>([]);
  const [refused, setRefused] = useState(false);
  const [clock, setClock] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [sending, setSending] = useState(false);
  /** The player's own vote, keyed by council and round so a revote starts clean. */
  const [mine, setMine] = useState<{ key: string; candidateId: string | null } | null>(null);

  useEffect(() => watchSeason(seasonId, setSeason, () => setRefused(true)), [seasonId]);
  useEffect(() => watchPlayers(seasonId, setPlayers), [seasonId]);
  useEffect(() => watchCouncils(seasonId, setCouncils, () => setRefused(true)), [seasonId]);

  // The jury vote is the finale's, and has its own screen.
  const live = pickCouncil(
    councils.filter((c) => c.council.kind !== "jury"),
    user?.uid,
  );
  const beat = beatFor(live, clock);
  const roundKey = live ? `${live.council.id}:${live.council.revoteRound}` : null;

  // Nudge the council along on a beat. Set state only from the async answer.
  useEffect(() => {
    if (!user) return;
    let stopped = false;
    let timer: number | undefined;
    const run = async () => {
      try {
        const answer = await tickCouncils(await user.getIdToken(), seasonId);
        if (!stopped) setProblem(answer.ok ? null : (answer.message ?? null));
      } catch {
        // No signal for a moment. The next beat tries again.
      }
      if (stopped) return;
      setClock(nowMs());
      timer = window.setTimeout(run, beat);
    };
    void run();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [user, seasonId, beat]);

  // Ask the server for this player's own vote when the council or round changes.
  useEffect(() => {
    if (!user || !live || !roundKey) return;
    let stopped = false;
    void (async () => {
      const candidateId = await myVote(await user.getIdToken(), seasonId, live.council.id);
      if (!stopped) setMine({ key: roundKey, candidateId });
    })();
    return () => {
      stopped = true;
    };
    // The round key covers the council; the whole document changes every beat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, seasonId, roundKey]);

  const nameOf = (id: string) => players.find((p) => p.id === id)?.displayName ?? "A player";

  if (!configured) {
    return (
      <Shell step="Tribal council" title="No database behind this build">
        <p className="text-mute">Council runs on a live season. Try the demo instead.</p>
        <p className="mt-4">
          <Link href="/council" className="text-gold underline">
            Run a council on one phone
          </Link>
        </p>
      </Shell>
    );
  }

  if (loading || (user && !season && !refused)) {
    return <Shell step="Tribal council" title="One moment">{null}</Shell>;
  }

  if (!user || refused || !season) {
    return (
      <Shell step="Tribal council" title="You&rsquo;re not in this one">
        <p className="text-mute">Council is for the players in this season. Sign in with the account you joined on.</p>
        <p className="mt-4">
          <Link href="/seasons" className="text-gold underline">
            My seasons
          </Link>
        </p>
      </Shell>
    );
  }

  const host = getHost(season.setup.hostId);
  const uid = user.uid;

  if (!live) {
    const next =
      clock === null
        ? undefined
        : season.plan.periods.find((p) => p.council && Date.parse(p.council.at) > clock);
    if (season.status === "final" || season.status === "complete") {
      return (
        <Shell step="Tribal council" title="Councils are over">
          <Note>The last torch has gone out. What is left is the finale.</Note>
          <p className="mt-4">
            <Link href={`/season/${seasonId}/finale`} className="text-gold underline">
              Go to the finale
            </Link>
          </p>
        </Shell>
      );
    }
    return (
      <Shell step="Tribal council" title="No council tonight">
        <Note>
          {next?.council
            ? `The next council is ${next.label}, ${timeOf(next.council.at)}. Keep this open and it starts on its own.`
            : "There is no council on the calendar right now."}
        </Note>
        {problem ? <p className="mt-4 text-sm text-fire">{problem}</p> : null}
      </Shell>
    );
  }

  const c = live.council;
  const period = season.plan.periods.find((p) => p.index === c.period);
  const isRevote = c.status === "revote";
  const step = `${period?.label ?? `Week ${c.period}`} · ${isRevote ? "The revote" : "Tribal council"}`;
  const amVoter = c.voterIds.includes(uid);
  const sittingOut = isRevote && (c.revoteCandidateIds ?? []).includes(uid);
  const myCurrent = mine && mine.key === roundKey ? mine.candidateId : null;
  const lastRound = live.rounds[live.rounds.length - 1];

  async function vote() {
    if (!picked || !user || !live || sending) return;
    setSending(true);
    try {
      const check = await castVote(await user.getIdToken(), seasonId, live.council.id, picked);
      if (check.ok) {
        setMine({ key: roundKey as string, candidateId: picked });
        setChanging(false);
        setProblem(null);
      } else {
        setProblem(check.message ?? "That vote did not go through.");
      }
    } catch {
      setProblem("No signal. Your vote did not go through; try again.");
    } finally {
      setSending(false);
    }
  }

  // Said the moment voting closes and not before, so nobody votes around it.
  const idols = (live.idols ?? []).map((i) => (
    <section key={i.playerId} className="mt-5 rounded-2xl border-2 border-gold bg-gold/10 p-5 text-center">
      <h2 className="text-2xl text-gold">{i.playerId === uid ? "You" : nameOf(i.playerId)} played a hidden idol</h2>
      <p className="mt-1 text-txt">
        {i.votes === 0
          ? `Nobody voted for ${i.playerId === uid ? "you" : nameOf(i.playerId)} anyway.`
          : `${i.votes} ${i.votes === 1 ? "vote" : "votes"} against ${i.playerId === uid ? "you" : nameOf(i.playerId)} ${i.votes === 1 ? "doesn't" : "don't"} count.`}
      </p>
    </section>
  ));

  // ---------- Settled: the torch goes out ----------
  if (c.status === "settled" && live.outcome) {
    const outIds = live.outcome.outIds;
    const meOut = outIds.includes(uid);
    const names = outIds.map(nameOf).join(" and ");
    const exileClosed = !season.plan.exileReturnPeriods.some((r) => r > c.period);
    return (
      <Shell step={step} title={meOut ? "Your torch is out" : `${names}'s torch is out`}>
        <div className="mt-2 flex justify-center gap-10 py-6" aria-hidden>
          {outIds.map((id) => (
            <OutTorch key={id} />
          ))}
        </div>
        <HostLine name={meOut ? host.name : `${host.name}, to ${names}`}>{hostLines(host, "torch-out", exileClosed)[0]}</HostLine>
        <p className="mt-4 text-mute">{live.outcome.summary}</p>
        {idols}
        <CountList tally={live.outcome.tally} outIds={outIds} tiedIds={[]} nameOf={nameOf} />
        {meOut && players.find((p) => p.id === uid)?.status === "exile" ? (
          <p className="mt-6">
            <Link
              href={`/season/${seasonId}/exile`}
              className="block rounded-xl bg-fire px-4 py-3 text-center font-display text-xl text-night"
            >
              Go to Exile Island
            </Link>
            <span className="mt-2 block text-center text-sm text-mute">You are still playing.</span>
          </p>
        ) : null}
      </Shell>
    );
  }

  // ---------- Votes being read ----------
  if (live.reveal) {
    const shown = live.reveal.revealed;
    const current = shown[shown.length - 1];
    const lines = hostLines(host, "vote-reveal");
    const decisive = shown.some((v) => v.decisive) && shown.length < live.reveal.total;
    const allRead = shown.length === live.reveal.total;
    return (
      <Shell step={step} title="The votes">
        {current ? (
          <HostLine name={host.name}>{lines[Math.min(shown.length - 1, lines.length - 1)]}</HostLine>
        ) : (
          <Note>Voting is closed. The votes are read one at a time, in a random order.</Note>
        )}
        {isRevote ? null : idols}
        <div className="mt-6 flex min-h-[170px] flex-col items-center justify-center rounded-2xl border border-edge bg-night-2 p-6 text-center">
          {current ? (
            <VoteCard key={current.index} index={current.index} total={live.reveal.total} name={nameOf(current.candidateId)} id={current.candidateId} />
          ) : (
            <p className="text-mute">
              {live.reveal.total === 0 ? "Nobody voted." : `${live.reveal.total} votes. The first is coming.`}
            </p>
          )}
        </div>
        {decisive ? (
          <p className="mt-4 text-center text-sm font-semibold text-gold">
            That settles it. No vote still to read can change who goes.
          </p>
        ) : null}
        {allRead ? <p className="mt-4 text-center text-sm text-mute">That is every vote. The count is next.</p> : null}
        {current ? <FlameTally lines={current.runningTally} nameOf={nameOf} /> : null}
      </Shell>
    );
  }

  // ---------- Voting open ----------
  const names = isRevote ? (c.revoteCandidateIds ?? []) : c.candidateIds;
  const opening = isRevote ? (
    <>
      {lastRound ? (
        <CountList tally={lastRound.outcome.tally} outIds={[]} tiedIds={lastRound.outcome.tiedIds} nameOf={nameOf} />
      ) : null}
      <div className="mt-6">
        <Note>The count is level. Everybody not tied votes again, and only the tied can be named.</Note>
      </div>
      {idols}
    </>
  ) : (
    <HostLine name={host.name}>{hostLines(host, "council-open")[0]}</HostLine>
  );
  const closes = <p className="mt-4 text-sm text-mute">Voting closes {timeOf(live.closesAt)}.</p>;

  if (!amVoter) {
    return (
      <Shell step={step} title={isRevote ? "The revote" : "Tribal council"}>
        {opening}
        {closes}
        <p className="mt-6 text-mute">
          {c.tribeId && players.find((p) => p.id === uid)?.status === "in"
            ? "Your tribe won the challenge, so you're all safe tonight. Keep this open: the votes are read here, live."
            : "You are not voting at this council. Keep this open: the votes are read here, live."}
        </p>
      </Shell>
    );
  }

  if (sittingOut) {
    return (
      <Shell step={step} title="Vote again">
        {opening}
        {closes}
        <div className="mt-6 rounded-2xl border border-edge bg-night-2 p-5">
          <p className="text-lg text-txt">The vote is tied on you.</p>
          <p className="mt-2 text-mute">This round is for everybody else. Keep this open: the revote is read here.</p>
        </div>
      </Shell>
    );
  }

  if (myCurrent && !changing) {
    return (
      <Shell step={step} title={isRevote ? "Vote again" : "Tribal council"}>
        {opening}
        <div className="mt-6 rounded-2xl border border-gold/40 bg-gold/10 p-5">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">Your vote is in</p>
          <p className="mt-2 flex items-center gap-3 text-2xl text-sand">
            <Face id={myCurrent} name={nameOf(myCurrent)} />
            {nameOf(myCurrent)}
          </p>
          <p className="mt-2 text-sm text-mute">
            Nobody can see it, the organiser included. You can change it until council closes.
          </p>
          <button
            type="button"
            onClick={() => {
              setPicked(myCurrent);
              setChanging(true);
            }}
            className="mt-5 w-full rounded-full border border-edge py-3 text-sand hover:border-gold"
          >
            Change my vote
          </button>
        </div>
        {isRevote ? null : <IdolPlay user={user} seasonId={seasonId} councilId={c.id} />}
        {closes}
        <p className="mt-2 text-sm text-mute">Keep this open. The votes are read here the moment it closes.</p>
      </Shell>
    );
  }

  const choice = picked && names.includes(picked) ? picked : null;
  return (
    <Shell step={step} title={isRevote ? "Vote again" : "Tribal council"}>
      {opening}
      {closes}
      {isRevote ? null : <IdolPlay user={user} seasonId={seasonId} councilId={c.id} />}
      <p className="mt-6 text-sm text-mute">Tap the player you want to vote out.</p>
      <ul className="mt-3 grid grid-cols-2 gap-3">
        {names.map((id) => {
          const check = checkBallot({ ...c, ballots: [] }, uid, id);
          const immune = c.immuneIds.includes(id);
          const selected = choice === id;
          return (
            <li key={id}>
              <button
                type="button"
                disabled={!check.ok}
                onClick={() => setPicked(id)}
                aria-pressed={selected}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                  selected ? "border-fire bg-fire/15" : "border-edge bg-night-2 hover:border-mute"
                } ${check.ok ? "cursor-pointer" : "cursor-not-allowed opacity-45"}`}
              >
                <Face id={id} name={nameOf(id)} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-sand">{nameOf(id)}</span>
                  <span className="block text-[11px] tracking-wide text-mute uppercase">
                    {id === uid ? "That's you" : immune ? "Immunity" : selected ? "Your pick" : " "}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled={!choice || sending}
        onClick={vote}
        className="mt-6 w-full rounded-full bg-fire py-4 font-semibold text-night disabled:opacity-40"
      >
        {sending ? "Sending" : choice ? `Vote for ${nameOf(choice)}` : "Pick a name"}
      </button>
      {problem ? <p className="mt-4 text-center text-sm text-fire">{problem}</p> : null}
      <p className="mt-4 text-center text-sm text-mute">Your vote is secret until the votes are read.</p>
    </Shell>
  );
}
