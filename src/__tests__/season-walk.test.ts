/**
 * One whole Classic season, driven through every module that exists.
 *
 * The unit tests each prove one module right on its own. This one proves they
 * fit: game core plans the season and moves the players, the challenge engine
 * scores the week and hands out immunity, voting runs the councils and the
 * finale, and messaging is asked at the end whether the out-group ever leaked.
 *
 * It asserts the invariants rather than a scripted result. Who goes out in week
 * three is arithmetic and would only pin this test to today's fixtures; that
 * nobody holding immunity ever goes out is a rule, and so is a jury that cannot
 * tie. Those are the things worth failing over.
 */
import { describe, expect, it } from "vitest";
import {
  activePlayers,
  createSeason,
  defaultSetup,
  exilePlayers,
  juryPlayers,
  newPlayer,
  planSeason,
  splitTribes,
  voteOut,
  type Player,
  type Tribe,
} from "@/modules/game-core";
import {
  openInstance,
  scoreEntry,
  settleChallenge,
  stampEntry,
  submitEntry,
  type Challenge,
  type ChallengeInstance,
  type Entry,
} from "@/modules/challenge-engine";
import {
  castBallot,
  juryIsOdd,
  jurySeats,
  openCouncil,
  openJuryCouncil,
  openRevote,
  settleCouncil,
  settleJury,
  standingCandidates,
  type Council,
} from "@/modules/voting";
import { findLeaks, seasonRooms, type MessagingSeasonState } from "@/modules/messaging";

const SEASON = "season-walk";
const ORGANISER = "org";

/** A score that is stable per player, so the ladder never has to be random. */
function scoreFor(playerId: string, period: number): number {
  let h = 17;
  for (let i = 0; i < playerId.length; i++) h = (h * 31 + playerId.charCodeAt(i)) % 9973;
  return (h + period * 7) % 100;
}

function challengeFor(period: number): Challenge {
  return {
    id: `ch-${period}`,
    packIds: ["core", "club-ground"],
    familyId: `family-${period}`,
    name: `Week ${period} immunity`,
    type: "skill",
    kinds: ["immunity"],
    format: "hold",
    scoring: "highest",
    normalise: "raw",
    judging: "auto",
    result: "score",
    media: "none",
    needsLocation: false,
    scope: "individual",
    attempts: "one",
    minutes: { typical: 10 },
    players: { min: 2 },
    units: ["week"],
    twists: [],
    copy: {
      drop: "The week's challenge is live.",
      brief: "The week's immunity challenge.",
      proof: "The app keeps the score.",
      recap: "Immunity is settled.",
    },
  };
}

function instanceFor(
  challenge: Challenge,
  period: number,
  players: Player[],
  scope: "per-tribe" | "whole-game",
  tribeIds?: string[],
): ChallengeInstance {
  const day = String(period * 3).padStart(2, "0");
  return openInstance({
    id: `inst-${period}-${tribeIds?.join("-") ?? "all"}`,
    seasonId: SEASON,
    challenge,
    periodIndex: period,
    kind: "immunity",
    awardsImmunity: true,
    opensAt: `2027-02-${day}T09:00:00.000Z`,
    deadlineAt: `2027-02-${day}T20:00:00.000Z`,
    scope,
    tribeIds,
    eligiblePlayerIds: players.map((p) => p.id),
    seed: `seed-${period}`,
  });
}

/** Everybody still in has a go, and the app scores it. */
function runChallenge(instance: ChallengeInstance, players: Player[]): Entry[] {
  const day = instance.opensAt.slice(0, 10);
  return players.map((p) => {
    const { entry, check } = submitEntry({
      id: `entry-${instance.id}-${p.id}`,
      instance,
      playerId: p.id,
      tribeId: p.tribeId,
      source: "in-app-camera",
      stamp: stampEntry({
        seasonId: SEASON,
        instanceId: instance.id,
        playerId: p.id,
        takenAt: `${day}T14:00:00.000Z`,
        gps: { lat: -32.9, lng: 151.7 },
      }),
      submittedAt: `${day}T14:01:00.000Z`,
      twistMet: true,
    });
    expect(check.ok, `${p.id} could not submit in ${instance.id}`).toBe(true);
    return scoreEntry(entry as Entry, scoreFor(p.id, instance.periodIndex));
  });
}

/**
 * Vote the way a tribe actually would: pile onto the lowest scorer who is not
 * safe, and give the second-worst enough to be clearly second on a double.
 */
function voteAtCouncil(
  council: Council,
  standings: { playerId: string; score: number }[],
  castAt: string,
): Council {
  const byWorst = [...standingCandidates(council)].sort(
    (a, b) =>
      (standings.find((s) => s.playerId === a)?.score ?? 0) -
      (standings.find((s) => s.playerId === b)?.score ?? 0),
  );
  const targets = byWorst.slice(0, council.eliminations);
  const picks = new Map<string, string>();
  const voters = council.voterIds;

  // Fill the lower places with a small, exact number of votes each, so the
  // boundary between going out and staying in falls on a gap rather than a tie.
  // The worst scorer takes everything left over and so is clearly first.
  let vi = 0;
  for (let i = targets.length - 1; i >= 1; i--) {
    const need = targets.length - i + 1;
    let given = 0;
    while (given < need && vi < voters.length) {
      const voterId = voters[vi++];
      if (voterId === targets[i]) continue;
      picks.set(voterId, targets[i]);
      given++;
    }
  }
  for (const voterId of voters) {
    if (picks.has(voterId)) continue;
    const pick =
      voterId === targets[0]
        ? (targets[1] ?? byWorst.find((c) => c !== voterId) as string)
        : targets[0];
    picks.set(voterId, pick);
  }

  let out = council;
  for (const [voterId, pick] of picks) {
    const { council: next, check } = castBallot(out, voterId, pick, castAt);
    expect(check.ok, `${voterId} could not vote for ${pick}`).toBe(true);
    out = next;
  }
  return out;
}

/** Settle, and run the revote if the room could not separate them. */
function settleWithRevote(council: Council, castAt: string) {
  let outcome = settleCouncil(council);
  if (!outcome.needsRevote) return outcome;

  let revote = openRevote(council, outcome);
  const tied = revote.revoteCandidateIds ?? [];
  for (const voterId of revote.voterIds.filter((id) => !tied.includes(id))) {
    revote = castBallot(revote, voterId, tied[0], castAt).council;
  }
  outcome = settleCouncil(revote);
  expect(outcome.needsRevote, "the revote did not settle it either").toBe(false);
  return outcome;
}

describe("a whole Classic season", () => {
  it("runs from setup to one winner, with every rule holding on the way", () => {
    const setup = defaultSetup({ playerCount: 20, startDate: "2027-02-01", finalistCount: 3 });
    const season = createSeason(setup, ORGANISER, { id: SEASON, now: new Date("2027-01-20") });
    const plan = planSeason(setup);

    expect(plan.totals.periods).toBe(8);
    expect(plan.mergeAtPeriod).toBe(4);
    expect(plan.exileReturnPeriods).toEqual([5]);
    expect(plan.totals.eliminations).toBe(18);

    // Twenty players, split into two tribes of ten.
    let players: Player[] = Array.from({ length: 20 }, (_, i) =>
      newPlayer(SEASON, `Player ${i + 1}`, { id: `p${String(i + 1).padStart(2, "0")}`, status: "in" }),
    );
    const split = splitTribes(
      players.map((p) => ({ id: p.id, displayName: p.displayName })),
      "random",
      { seed: 11 },
    );
    expect(split.pending).toBe(false);
    expect(split.tribes.map((t) => t.memberIds.length)).toEqual([10, 10]);

    let tribes: Tribe[] = split.tribes.map((t) => ({ ...t, seasonId: SEASON }));
    const tribeOf = new Map<string, string>();
    for (const t of tribes) for (const id of t.memberIds) tribeOf.set(id, t.id);
    players = players.map((p) => ({ ...p, tribeId: tribeOf.get(p.id) }));

    const immunityLog: { period: number; immuneIds: string[] }[] = [];
    const outLog: { period: number; playerId: string; to: "exile" | "jury" }[] = [];
    let returnedId: string | undefined;

    for (const period of plan.periods) {
      if (!period.council) continue;
      const perTribe = period.council.perTribe;
      const inPlay = activePlayers(players);
      const challenge = challengeFor(period.index);

      // The week's challenge, scored, and immunity announced. Before the merge
      // it runs once per tribe, so each side has somebody safe; after it, once.
      const sides: { tribeIds?: string[]; members: Player[] }[] = perTribe
        ? tribes
            .filter((t) => !t.merged)
            .map((t) => ({
              tribeIds: [t.id],
              members: inPlay.filter((p) => p.tribeId === t.id),
            }))
        : [{ members: inPlay }];

      const entries: Entry[] = [];
      const immuneIds: string[] = [];
      for (const side of sides) {
        const instance = instanceFor(
          challenge,
          period.index,
          side.members,
          perTribe ? "per-tribe" : "whole-game",
          side.tribeIds,
        );
        const sideEntries = runChallenge(instance, side.members);
        entries.push(...sideEntries);
        const result = settleChallenge({
          instance,
          challenge,
          entries: sideEntries,
          settledAt: instance.deadlineAt,
        });
        expect(
          result.immunityUnawarded,
          `week ${period.index} awarded nobody immunity`,
        ).toBeUndefined();
        expect(result.immunePlayerIds).toHaveLength(1);
        immuneIds.push(...result.immunePlayerIds);
      }
      const immunity = { immuneIds };
      expect(immunity.immuneIds.length).toBe(perTribe ? 2 : 1);
      immunityLog.push({ period: period.index, immuneIds: immunity.immuneIds });

      const standings = entries.map((e) => ({ playerId: e.playerId, score: e.score as number }));
      const councilAt = `2027-02-${String(period.index * 3).padStart(2, "0")}T20:00:00.000Z`;

      // Pre-merge both tribes council on the same night. Three torches across two
      // tribes does not divide, so one loses two: an open question in the PRD,
      // alternated here so the walk is even over the season.
      const groups = perTribe
        ? tribes
            .filter((t) => !t.merged)
            .map((t, i) => ({
              tribeId: t.id,
              members: inPlay.filter((p) => p.tribeId === t.id),
              eliminations:
                period.council!.eliminations === 3
                  ? period.index % 2 === 1
                    ? i === 0
                      ? 2
                      : 1
                    : i === 0
                      ? 1
                      : 2
                  : 1,
            }))
        : [
            {
              tribeId: undefined,
              members: inPlay,
              eliminations: period.council.eliminations,
            },
          ];

      expect(groups.reduce((n, g) => n + g.eliminations, 0)).toBe(period.council.eliminations);

      for (const group of groups) {
        const council = openCouncil({
          id: `council-${period.index}-${group.tribeId ?? "merged"}`,
          seasonId: SEASON,
          period: period.index,
          at: councilAt,
          voterIds: group.members.map((p) => p.id),
          immuneIds: immunity.immuneIds.filter((id) => group.members.some((p) => p.id === id)),
          eliminations: group.eliminations,
          tribeId: group.tribeId,
        });

        const voted = voteAtCouncil(council, standings, councilAt);
        const outcome = settleWithRevote(voted, councilAt);

        expect(outcome.outIds).toHaveLength(group.eliminations);
        for (const id of outcome.outIds) {
          expect(
            immunity.immuneIds,
            `week ${period.index}: ${id} held immunity and went out anyway`,
          ).not.toContain(id);
        }

        // Exile Island closes after the week-five return duel.
        const exileStillOpen = period.index < 5;
        for (const id of outcome.outIds) {
          players = players.map((p) => (p.id === id ? voteOut(p, period.index, exileStillOpen) : p));
          outLog.push({ period: period.index, playerId: id, to: exileStillOpen ? "exile" : "jury" });
        }
      }

      // The merge.
      if (period.index === plan.mergeAtPeriod) {
        const left = activePlayers(players).map((p) => p.id);
        tribes = [
          ...tribes.map((t) => ({ ...t, memberIds: t.memberIds })),
          { id: "merged", seasonId: SEASON, name: "One Island", colour: "#ffc142", memberIds: left, merged: true },
        ];
        players = players.map((p) =>
          left.includes(p.id) ? { ...p, tribeId: "merged" } : p,
        );
      }

      // One Exile player wins the duel and comes back.
      if (plan.exileReturnPeriods.includes(period.index)) {
        const champion = exilePlayers(players)[0];
        expect(champion, "nobody was on Exile Island to come back").toBeDefined();
        returnedId = champion.id;
        players = players.map((p) =>
          p.id === champion.id
            ? { ...p, status: "in", tribeId: "merged", leftAtPeriod: undefined }
            : p,
        );
      }

      expect(
        activePlayers(players).length,
        `week ${period.index} left the wrong number standing`,
      ).toBe(period.playersRemaining);
    }

    // ---- The finale ----
    const finalists = activePlayers(players);
    expect(finalists).toHaveLength(3);
    players = players.map((p) =>
      finalists.some((f) => f.id === p.id) ? { ...p, status: "finalist" } : p,
    );

    expect(juryPlayers(players)).toHaveLength(6);
    expect(exilePlayers(players)).toHaveLength(11);
    expect(juryPlayers(players).length + exilePlayers(players).length + finalists.length).toBe(20);

    const exileChampionId = exilePlayers(players)[0].id;
    const seats = jurySeats({ players, exileChampionId });
    expect(seats).toHaveLength(7);
    expect(juryIsOdd(seats)).toBe(true);
    expect(seats.filter((s) => s.isExileChampion)).toHaveLength(1);

    let jury = openJuryCouncil({
      id: "jury-final",
      seasonId: SEASON,
      period: plan.finalePeriod,
      at: "2027-03-29T20:00:00.000Z",
      seats,
      finalistIds: finalists.map((f) => f.id),
    });
    expect(jury.voterIds).toHaveLength(7);

    // A head to head between the first two finalists: seven votes cannot split.
    jury.voterIds.forEach((voterId, i) => {
      const pick = i % 2 === 0 ? finalists[0].id : finalists[1].id;
      const { council, check } = castBallot(jury, voterId, pick, "2027-03-29T20:30:00.000Z");
      expect(check.ok, `juror ${voterId} could not vote`).toBe(true);
      jury = council;
    });

    const result = settleJury(jury);
    expect(result.tiedIds).toEqual([]);
    expect(result.winnerId).toBe(finalists[0].id);
    expect(result.abstainedIds).toEqual([]);

    players = players.map((p) => (p.id === result.winnerId ? { ...p, status: "winner" } : p));
    expect(players.filter((p) => p.status === "winner")).toHaveLength(1);

    // ---- What the season produced ----
    expect(outLog).toHaveLength(18);
    expect(outLog.filter((o) => o.to === "exile")).toHaveLength(12);
    expect(outLog.filter((o) => o.to === "jury")).toHaveLength(6);
    expect(returnedId).toBeDefined();
    expect(immunityLog).toHaveLength(7);
    expect(season.plan.totals.councils).toBe(7);

    // ---- And the rule the whole social layer exists to hold ----
    const exiles = exilePlayers(players);
    const messagingState: MessagingSeasonState = {
      seasonId: SEASON,
      period: plan.finalePeriod,
      players,
      tribes,
      exileTribes: [
        { id: "x1", seasonId: SEASON, name: "Drift", colour: "#2f7fa8", memberIds: exiles.slice(0, 6).map((p) => p.id), merged: false },
        { id: "x2", seasonId: SEASON, name: "Reef", colour: "#5d8a3a", memberIds: exiles.slice(6).map((p) => p.id), merged: false },
      ],
      exileClosed: true,
      junior: false,
      oversight: "nobody",
      openDisputeIds: [],
      settledDisputeIds: [],
      playerMadeRooms: [
        { id: "al-finalists", kind: "alliance", playerIds: finalists.map((f) => f.id), openedAtPeriod: 5 },
        { id: "p-two", kind: "private", playerIds: [finalists[0].id, finalists[1].id], openedAtPeriod: 2 },
      ],
      supportPlayerIds: [],
      returnedPlayerIds: returnedId ? [returnedId] : [],
      returnedPlayerHistory: "reopen-old-rooms",
    };

    expect(seasonRooms(messagingState).length).toBeGreaterThan(0);
    expect(
      findLeaks(messagingState),
      "a season that ran to the end left a writable room with both sides in it",
    ).toEqual([]);
  });
});
