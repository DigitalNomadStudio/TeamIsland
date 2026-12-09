/**
 * The bunker: dispute review.
 *
 * Named after the NRL's, because "send it to the bunker" needs no explaining.
 * Every rule in here is settled in the PRD's Decisions table, 6 December 2026,
 * bar how many requests a team gets, which is still open and so is a parameter.
 *
 * The shape of it: a team raises a request and another player backs it, the host
 * checks the stamp and makes a first call, and if that does not settle it the
 * panel of everybody who is out rules by majority. A tie leaves the entry
 * standing, because the burden is on the team that raised it. The host presents
 * the verdict and never decides it.
 */
import type {
  BunkerAllowance,
  BunkerCheck,
  BunkerRefusal,
  BunkerRequest,
  BunkerVerdict,
  BunkerVote,
  ChallengeInstance,
  Entry,
  HostCall,
} from "./types";

/**
 * The panel opens once three people are out. Counting Exile Island as well as
 * the jury opens it around week two rather than week six, which is the whole
 * reason it is the eliminated pool and not the jury alone.
 */
export const PANEL_OPENS_AT = 3;

/**
 * How many requests a team gets a season. Open in the PRD — a limited number, a
 * wagered stake, or both — so this is a starting point, not a decision.
 */
export const DEFAULT_REQUESTS_PER_TEAM = 3;

const REFUSAL_MESSAGES: Record<BunkerRefusal, string> = {
  "no-seconder": "Somebody else has to back this before it goes up. It is the team's call, not one player's.",
  "seconder-is-raiser": "You cannot second your own request.",
  "not-the-same-team": "The player backing this has to be on your team.",
  "raiser-not-in-play": "Only a player still in the season can raise this.",
  "seconder-not-in-play": "The player backing this is out of the season.",
  "own-entry": "You cannot send your own entry to the bunker.",
  "own-tribe-entry": "That entry is your own tribe's. The bunker is for the other team's.",
  "none-left": "Your team has no bunker requests left this season.",
  "already-raised": "That entry is already in the bunker.",
  "entry-not-scorable": "That entry is not standing, so there is nothing to rule on.",
};

/** Everybody out of the season: Exile Island and jury alike. */
export function panelMembers(players: { id: string; status: string }[]): string[] {
  return players.filter((p) => p.status === "exile" || p.status === "jury").map((p) => p.id);
}

export function panelIsOpen(players: { id: string; status: string }[]): boolean {
  return panelMembers(players).length >= PANEL_OPENS_AT;
}

/**
 * What a team has left. A request that is upheld comes back to them, so good
 * judgement costs nothing and a fishing expedition runs the team dry.
 * Decision, 6 December 2026, reversing the 5 December "spent either way".
 */
export function bunkerAllowance(
  requests: BunkerRequest[],
  total = DEFAULT_REQUESTS_PER_TEAM,
): BunkerAllowance {
  const spent = requests.filter((r) => r.status !== "closed" && r.upheld !== true).length;
  return { total, spent, left: Math.max(0, total - spent) };
}

export interface RaiseArgs {
  id: string;
  seasonId: string;
  entry: Entry;
  period: number;
  raisedById: string;
  secondedById?: string;
  grounds: string;
  raisedAt: string;
  /** Who is still in the season, with their tribe. */
  inPlay: { id: string; tribeId?: string }[];
  /** True once the tribes are one. After the merge a seconder is any two remaining players. */
  merged: boolean;
  /** Requests this team has already raised this season. */
  existing?: BunkerRequest[];
  total?: number;
}

export function checkRequest(args: RaiseArgs): BunkerCheck {
  const refuse = (reason: BunkerRefusal): BunkerCheck => ({
    ok: false,
    reason,
    message: REFUSAL_MESSAGES[reason],
  });

  if (!args.secondedById) return refuse("no-seconder");
  if (args.secondedById === args.raisedById) return refuse("seconder-is-raiser");

  const raiser = args.inPlay.find((p) => p.id === args.raisedById);
  const seconder = args.inPlay.find((p) => p.id === args.secondedById);
  if (!raiser) return refuse("raiser-not-in-play");
  if (!seconder) return refuse("seconder-not-in-play");

  // Pre-merge the request belongs to a tribe. After it, any two of the
  // remaining players are the team: same spirit, which is that it is never one
  // person's whinge.
  if (!args.merged && raiser.tribeId !== seconder.tribeId) return refuse("not-the-same-team");

  if (args.entry.playerId === args.raisedById || args.entry.playerId === args.secondedById) {
    return refuse("own-entry");
  }
  if (!args.merged && args.entry.tribeId && args.entry.tribeId === raiser.tribeId) {
    return refuse("own-tribe-entry");
  }

  if (args.entry.status === "struck" || args.entry.status === "missed") {
    return refuse("entry-not-scorable");
  }
  if ((args.existing ?? []).some((r) => r.entryId === args.entry.id && r.status !== "closed")) {
    return refuse("already-raised");
  }
  if (bunkerAllowance(args.existing ?? [], args.total).left <= 0) return refuse("none-left");

  return { ok: true };
}

export function raiseRequest(args: RaiseArgs): { request?: BunkerRequest; check: BunkerCheck } {
  const check = checkRequest(args);
  if (!check.ok) return { check };
  const raiser = args.inPlay.find((p) => p.id === args.raisedById);
  return {
    check,
    request: {
      id: args.id,
      seasonId: args.seasonId,
      entryId: args.entry.id,
      period: args.period,
      raisedById: args.raisedById,
      secondedById: args.secondedById as string,
      tribeId: args.merged ? undefined : raiser?.tribeId,
      grounds: args.grounds,
      status: "open",
      votes: [],
      raisedAt: args.raisedAt,
    },
  };
}

/**
 * The host's first call. It checks the stamp, the GPS and the twist, and nothing
 * else — no judgement about whether the entry was any good. That is what covers
 * the early weeks, before there is a panel worth having.
 *
 * `gpsExpected` is the challenge's own requirement: a rally stop has a place an
 * entry has to be taken at, most challenges do not.
 */
export function hostFirstCall(
  entry: Entry,
  instance: ChallengeInstance,
  options: { gpsExpected?: boolean; twistMet?: boolean } = {},
): HostCall {
  if (entry.source !== "in-app-camera") return "struck";
  if (entry.stamp.instanceId !== instance.id) return "struck";
  if (entry.stamp.playerId !== entry.playerId) return "struck";
  if (Date.parse(entry.stamp.takenAt) > Date.parse(instance.deadlineAt)) return "struck";
  if (Date.parse(entry.stamp.takenAt) < Date.parse(instance.opensAt)) return "struck";
  if (options.gpsExpected && !entry.stamp.gps) return "struck";
  if (instance.twist && options.twistMet === false) return "struck";

  // The stamp is sound. Whether the entry actually met the task is not the
  // host's to decide, so anything still in doubt goes to the panel.
  if (instance.twist && options.twistMet === undefined) return "unclear";
  return "stands";
}

/** Record the host's call. A clear call settles it; anything else goes to the panel. */
export function applyHostCall(request: BunkerRequest, call: HostCall): BunkerRequest {
  if (call === "unclear") return { ...request, hostCall: call, status: "with-panel" };
  return {
    ...request,
    hostCall: call,
    status: "settled",
    verdict: call,
    upheld: call === "struck",
  };
}

/** One vote per panel member. Changing it before the ruling is fine. */
export function castPanelVote(
  request: BunkerRequest,
  voterId: string,
  verdict: BunkerVerdict,
  castAt: string,
  panel: string[],
): { request: BunkerRequest; ok: boolean } {
  if (request.status !== "with-panel" || !panel.includes(voterId)) {
    return { request, ok: false };
  }
  const vote: BunkerVote = { requestId: request.id, voterId, verdict, castAt };
  const kept = request.votes.filter((v) => v.voterId !== voterId);
  return { request: { ...request, votes: [...kept, vote] }, ok: true };
}

/**
 * The panel rules. Majority wins; a tie leaves the entry standing, because the
 * burden is on the team that raised it. A panel that cast nothing is a tie.
 */
export function rulePanel(request: BunkerRequest): BunkerRequest {
  const struck = request.votes.filter((v) => v.verdict === "struck").length;
  const stands = request.votes.filter((v) => v.verdict === "stands").length;
  const verdict: BunkerVerdict = struck > stands ? "struck" : "stands";
  return { ...request, status: "settled", verdict, upheld: verdict === "struck" };
}

/** Plain English for the host to present. The host announces it and never decides it. */
export function verdictSummary(request: BunkerRequest): string {
  if (request.status !== "settled" || !request.verdict) return "The bunker has not ruled yet.";
  const outcome = request.verdict === "struck" ? "The entry does not count." : "The entry stands.";

  if (request.hostCall && request.hostCall !== "unclear") return `The stamp settled it. ${outcome}`;
  if (request.votes.length === 0) return "The panel did not rule, so the entry stands.";

  const forIt = request.votes.filter((v) => v.verdict === request.verdict).length;
  const against = request.votes.length - forIt;
  if (forIt === against) return `The panel split ${forIt} apiece, so the entry stands.`;
  return `The panel ruled ${forIt} to ${against}. ${outcome}`;
}
