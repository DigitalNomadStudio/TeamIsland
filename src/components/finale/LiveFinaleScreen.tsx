"use client";

/**
 * The finale, live, on every phone at once. Watches the season, the players, the
 * finale document and the jury vote, and nudges the jury vote along on a beat the
 * way council does, so every phone sees the same vote read at the same moment.
 * Everything else moves on a button.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Player, Season } from "@/modules/game-core";
import { finaleReadiness, finaleStage, prizeLine, type Finale } from "@/modules/finale-sponsors";
import type { LiveCouncil } from "@/modules/voting";
import { getHost, hostLines } from "@/modules/host";
import { useUser } from "@/lib/firebase/auth";
import { watchPlayers, watchSeason } from "@/lib/firebase/seasons";
import { watchCouncils } from "@/lib/firebase/councils";
import { watchFinale, watchJuryVote } from "@/lib/firebase/finale";
import {
  castJuryVote,
  myJuryVote,
  openFinaleNow,
  openJuryVoteNow,
  readVotesNowAction,
  sendWordsToJury,
  tickFinale,
} from "@/app/season/[id]/finale/actions";
import { Shell } from "@/components/council/parts";
import { FinaleView, type FinaleActions } from "./FinaleView";

/** How often a phone nudges the jury vote along. */
const BEAT = { reading: 3_000, voting: 5_000, idle: 30_000 };

export function LiveFinaleScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const [season, setSeason] = useState<Season | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [councils, setCouncils] = useState<LiveCouncil[]>([]);
  const [finale, setFinale] = useState<Finale | null>(null);
  const [live, setLive] = useState<LiveCouncil | null>(null);
  const [refused, setRefused] = useState(false);
  /** The caller's own jury vote, keyed by round so a revote starts clean. */
  const [mine, setMine] = useState<{ key: string; candidateId: string | null } | null>(null);

  useEffect(() => watchSeason(seasonId, setSeason, () => setRefused(true)), [seasonId]);
  useEffect(() => watchPlayers(seasonId, setPlayers), [seasonId]);
  useEffect(() => watchCouncils(seasonId, setCouncils), [seasonId]);
  useEffect(() => watchFinale(seasonId, setFinale), [seasonId]);
  useEffect(() => watchJuryVote(seasonId, setLive), [seasonId]);

  const readiness = useMemo(
    () => (season ? finaleReadiness({ season, players, councils }) : null),
    [season, players, councils],
  );
  const stage = readiness ? finaleStage(finale, live, readiness.ready) : "not-yet";
  const beat = stage === "reading" ? BEAT.reading : stage === "voting" ? BEAT.voting : BEAT.idle;
  const roundKey = live ? `${live.council.id}:${live.council.revoteRound}` : null;

  // Nudge the jury vote along, and let the host say what is due.
  useEffect(() => {
    if (!user) return;
    let stopped = false;
    let timer: number | undefined;
    const run = async () => {
      try {
        await tickFinale(await user.getIdToken(), seasonId);
      } catch {
        // No signal for a moment. The next beat tries again.
      }
      if (!stopped) timer = window.setTimeout(run, beat);
    };
    void run();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [user, seasonId, beat]);

  // The caller's own vote, asked for when the round changes. Set from the answer only.
  useEffect(() => {
    if (!user || !roundKey) return;
    let stopped = false;
    void (async () => {
      const candidateId = await myJuryVote(await user.getIdToken(), seasonId);
      if (!stopped) setMine({ key: roundKey, candidateId });
    })();
    return () => {
      stopped = true;
    };
  }, [user, seasonId, roundKey]);

  if (!configured) {
    return (
      <Shell step="The finale" title="No database behind this build">
        <p className="text-mute">The finale runs on a live season.</p>
      </Shell>
    );
  }
  if (loading || (user && !season && !refused)) {
    return <Shell step="The finale" title="One moment">{null}</Shell>;
  }
  if (!user || refused || !season || !readiness) {
    return (
      <Shell step="The finale" title="You&rsquo;re not in this one">
        <p className="text-mute">The finale is for the players in this season. Sign in with the account you joined on.</p>
        <p className="mt-4">
          <Link href="/seasons" className="text-gold underline">
            My seasons
          </Link>
        </p>
      </Shell>
    );
  }

  const uid = user.uid;
  const host = getHost(season.setup.hostId);
  const runsIt = season.organiserId === uid || players.find((p) => p.id === uid)?.role === "offsider";
  const nameOf = (id: string) => players.find((p) => p.id === id)?.displayName ?? "A player";
  const token = () => user.getIdToken();

  const actions: FinaleActions = {
    open: async () => openFinaleNow(await token(), seasonId),
    say: async (body) => sendWordsToJury(await token(), seasonId, body),
    openVote: async () => openJuryVoteNow(await token(), seasonId),
    vote: async (candidateId) => {
      const check = await castJuryVote(await token(), seasonId, candidateId);
      if (check.ok && roundKey) setMine({ key: roundKey, candidateId });
      return check;
    },
    readNow: async () => readVotesNowAction(await token(), seasonId),
  };

  return (
    <FinaleView
      seasonId={seasonId}
      stage={stage}
      readiness={readiness}
      finale={finale}
      live={live}
      me={uid}
      runsIt={runsIt}
      nameOf={nameOf}
      myVote={mine && mine.key === roundKey ? mine.candidateId : null}
      hostName={host.name}
      juryLine={hostLines(host, "jury-vote")[0] ?? "The jury has voted. First vote."}
      winnerLine={hostLines(host, "winner-reveal")[0] ?? "The season is yours."}
      prizeLine={prizeLine(season)}
      exileChampionId={season.exileChampionId}
      actions={actions}
    />
  );
}
