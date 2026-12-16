/**
 * What the Exile Island screen shows, worked out for one person.
 *
 * Anybody in the season can see the ladder and how the two tribes are going:
 * the main game is meant to watch. The duel, the twist and the message are Exile
 * Island's business, so they are left out of what goes to any other phone rather
 * than hidden on it.
 *
 * Server only.
 */
import type { Firestore } from "firebase-admin/firestore";
import { exilePlayers } from "@/modules/game-core";
import { getChallenge, instanceIdFor, isPastDeadline, type ChallengeInstance } from "@/modules/challenge-engine";
import { exileLadder, exileTribesOf, pointsByPeriod, twistChoices, type TwistChoice } from "@/modules/exile";
import { getIsland } from "@/modules/island";
import { periodAt } from "@/modules/messaging";
import type { ExileReturnDoc, ExileWeekDoc } from "./exile-docs";
import { loadExileResults, loadExileWorld, returnDoc } from "./exile-server";

export interface ExileLadderLine {
  playerId: string;
  name: string;
  rank: number;
  total: number;
  /** Points in the latest period anybody has scored in. */
  latest: number;
  wins: number;
}

export interface ExileChallenge {
  id: string;
  name: string;
  kind: ChallengeInstance["kind"];
  deadlineAt: string;
  entered: boolean;
}

export interface ExileTribeView {
  id: string;
  name: string;
  colour: string;
  members: { id: string; name: string }[];
}

export interface ExileDuelView {
  label: string;
  opensAt: string;
  deadlineAt: string;
  state: "coming" | "open" | "closed";
  /** Set when it is open and this player is in it. */
  challengeId?: string;
  entered: boolean;
}

export interface ExileTwistView {
  period: number;
  label: string;
  tribe: string;
  chooser: string;
  mine: boolean;
  /** Empty for anybody but the one who chooses. */
  choices: TwistChoice[];
  chosen?: { name: string; words: string };
}

export interface ExileView {
  ok: boolean;
  message?: string;
  seasonName?: string;
  /** "Week 5". */
  period?: string;
  /** What a period is called in this season. */
  unit?: "week" | "night";
  meId?: string;
  /** On Exile Island, or looking in from somewhere else. */
  onExile?: boolean;
  ladder?: ExileLadderLine[];
  /** Which period `latest` counts. */
  latestLabel?: string;
  tribes?: ExileTribeView[];
  weeks?: { period: number; label: string; winner: string | null; score?: string }[];
  champion?: string;
  returned?: { name: string; label: string }[];
  // Exile Island only, from here down.
  challenges?: ExileChallenge[];
  duel?: ExileDuelView;
  lastDuel?: {
    label: string;
    winner: string | null;
    rows: { name: string; place: number | null; form: number; total: number; mine: boolean }[];
  };
  twist?: ExileTwistView;
  canSendMessage?: boolean;
}

export async function exileViewFor(db: Firestore, uid: string, seasonId: string, nowMs: number): Promise<ExileView> {
  const world = await loadExileWorld(db, seasonId);
  if (!world) return { ok: false, message: "That season is not there." };
  const { season, players, tribes, docs } = world;
  const me = players.find((p) => p.id === uid);
  if (!me && season.organiserId !== uid) return { ok: false, message: "You are not in this season." };
  const onExile = me?.status === "exile";
  const { plan } = season;
  const nameOf = (id: string) => players.find((p) => p.id === id)?.displayName ?? "A player";
  const labelOf = (period: number) => plan.periods.find((p) => p.index === period)?.label ?? "";
  const now = periodAt(plan, nowMs);

  const { results, instances, entries } = await loadExileResults(db, seasonId, nowMs);
  const exileTribes = exileTribesOf(tribes);
  const tribeName = (id: string) => exileTribes.find((t) => t.id === id)?.name ?? "A tribe";
  const latest = results.filter((r) => r.kind !== "return-duel").at(-1)?.periodIndex;
  const weeks = docs
    .filter((d): d is ExileWeekDoc => d.kind === "week")
    .sort((a, b) => b.period - a.period);

  const view: ExileView = {
    ok: true,
    seasonName: season.setup?.name ?? "",
    period: labelOf(now),
    unit: plan.unit,
    meId: uid,
    onExile,
    ladder: exileLadder(results, exilePlayers(players).map((p) => p.id)).map((r) => ({
      playerId: r.playerId,
      name: nameOf(r.playerId),
      rank: r.rank,
      total: r.total,
      latest: latest === undefined ? 0 : (pointsByPeriod(results, r.playerId)[latest] ?? 0),
      wins: r.wins,
    })),
    latestLabel: latest === undefined ? undefined : labelOf(latest),
    tribes: exileTribes.map((t) => ({
      id: t.id,
      name: t.name,
      colour: t.colour,
      members: t.memberIds.map((id) => ({ id, name: nameOf(id) })),
    })),
    weeks: weeks.map((w) => ({
      period: w.period,
      label: labelOf(w.period),
      winner: w.win ? tribeName(w.win.winnerTribeId) : null,
      score: w.win ? `${w.win.averages[w.win.winnerTribeId]} to ${w.win.averages[w.win.loserTribeId]}` : undefined,
    })),
    champion: season.exileChampionId ? nameOf(season.exileChampionId) : undefined,
    returned: players
      .filter((p) => p.returnedAtPeriod !== undefined)
      .sort((a, b) => (a.returnedAtPeriod ?? 0) - (b.returnedAtPeriod ?? 0))
      .map((p) => ({ name: p.displayName, label: labelOf(p.returnedAtPeriod as number) })),
  };
  if (!onExile) return view;

  const entered = new Set(entries.filter((e) => e.playerId === uid).map((e) => e.instanceId));
  const at = new Date(nowMs).toISOString();
  view.challenges = instances
    .filter((i) => i.kind !== "return-duel" && i.exilePlayerIds?.includes(uid) && !isPastDeadline(i, at))
    .map((i) => ({
      id: i.id,
      name: getChallenge(i.challengeId)?.name ?? "A challenge",
      kind: i.kind,
      deadlineAt: i.deadlineAt,
      entered: entered.has(i.id),
    }));

  // The next way back, if there is one still to come.
  const nextReturn = plan.exileReturnPeriods.filter((p) => !returnDoc(docs, p)).sort((a, b) => a - b)[0];
  const period = plan.periods.find((p) => p.index === nextReturn);
  const slot = period?.challenges.findIndex((c) => c.kind === "return-duel") ?? -1;
  if (period && slot >= 0) {
    const planned = period.challenges[slot];
    const id = instanceIdFor({ periodIndex: period.index, slot });
    const instance = instances.find((i) => i.id === id);
    view.duel = {
      label: period.label,
      opensAt: planned.opensAt,
      deadlineAt: planned.deadlineAt,
      state: nowMs > Date.parse(planned.deadlineAt) ? "closed" : instance ? "open" : "coming",
      challengeId: instance?.eligiblePlayerIds.includes(uid) ? id : undefined,
      entered: entered.has(id),
    };
  }

  const last = docs
    .filter((d): d is ExileReturnDoc => d.kind === "return")
    .sort((a, b) => b.period - a.period)[0];
  if (last) {
    view.lastDuel = {
      label: labelOf(last.period),
      winner: last.winnerId ? nameOf(last.winnerId) : null,
      rows: last.rows.map((r) => ({
        name: nameOf(r.playerId),
        place: r.place,
        form: r.form,
        total: r.total,
        mine: r.playerId === uid,
      })),
    };
  }

  const week = weeks[0];
  if (week?.win) {
    const choices = twistChoices(getIsland(season.setup?.islandId ?? ""), plan, week.period, nowMs);
    if (week.twist || choices.length > 0) {
      const mine = week.win.chooserId === uid;
      view.twist = {
        period: week.period,
        label: labelOf(week.period),
        tribe: tribeName(week.win.winnerTribeId),
        chooser: nameOf(week.win.chooserId),
        mine,
        choices: mine && !week.twist ? choices : [],
        chosen: week.twist ? { name: week.twist.name, words: week.twist.words } : undefined,
      };
    }
  }
  view.canSendMessage = !docs.some((d) => d.kind === "message" && d.period === now);
  return view;
}
