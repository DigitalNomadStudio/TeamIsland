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
  BunkerGround,
  BunkerRefusal,
  BunkerRequest,
  BunkerVerdict,
  BunkerVote,
  ChallengeFormat,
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

/**
 * The panel's day. "If an entry is disputed, the bunker panel has a full day to
 * rule on it" (PRD, the week). Council comes first if it is sooner, because a
 * dispute is settled before the vote.
 */
export const PANEL_HOURS = 24;

/**
 * The rules an entry can be said to break, as both sides read them. The first
 * four are what the host checks; the brief is the panel's alone.
 */
export const BUNKER_GROUNDS: Record<BunkerGround, { label: string; rule: string }> = {
  stamp: {
    label: "The stamp is wrong",
    rule: "An entry is taken in the app, by the player whose entry it is, for this challenge.",
  },
  window: {
    label: "It was taken outside the window",
    rule: "An entry is taken after the challenge opens and before its deadline.",
  },
  location: {
    label: "It was taken in the wrong place",
    rule: "Where a challenge names a place, the entry is taken there.",
  },
  twist: {
    label: "The twist is not in it",
    rule: "An entry shows the twist that dropped with the challenge.",
  },
  brief: {
    label: "It does not do what the brief asks",
    rule: "An entry does what the challenge's brief asks, as written.",
  },
  colour: {
    label: "It's the wrong colour",
    rule: "The thing in the photo is the colour that was asked for.",
  },
  question: {
    label: "It doesn't answer the question",
    rule: "The thing in the photo answers the question that was asked.",
  },
  word: {
    label: "That word doesn't count",
    rule: "It has to be a real word, spelt right, and not a name.",
  },
};

/** Reasons only people can judge. A sound stamp says nothing about them, so they go to the panel. */
const FOR_THE_PANEL: BunkerGround[] = ["brief", "colour", "question", "word"];

/**
 * What can be said against an entry in each kind of challenge. Les's call, 23 December
 * 2026: only reasons that make sense for that one. Where the app kept the score itself
 * there is nothing to argue about, so there are none.
 */
export function groundsFor(format: ChallengeFormat | undefined): BunkerGround[] {
  switch (format) {
    case "photo-brief":
      return ["colour", "question"];
    case "word-grid":
      return ["word"];
    case "far-photo":
      return ["location", "brief"];
    default:
      return [];
  }
}

const REFUSAL_MESSAGES: Record<BunkerRefusal, string> = {
  "no-seconder": "Somebody else has to back this before it goes up. It is the team's call, not one player's.",
  "seconder-is-raiser": "You cannot second your own request.",
  "not-the-same-team": "The player backing this has to be on your team.",
  "raiser-not-in-play": "Only a player still in the season can raise this.",
  "seconder-not-in-play": "The player backing this is out of the season.",
  "own-entry": "You cannot send your own entry to the bunker.",
  "own-tribe-entry": "That entry is your own tribe's. The bunker is for the other team's.",
  "other-tribe-entry": "This one is played inside each tribe. You can only question somebody in your own.",
  "none-left": "Your team has no bunker requests left this season.",
  "already-raised": "That entry has already gone to the bunker. It is not heard twice.",
  "entry-not-scorable": "That entry is not standing, so there is nothing to rule on.",
  "too-late": "Council has started. Anything about this challenge had to go to the bunker before it.",
  "not-waiting": "This one has already been backed.",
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
  // An ask nobody has backed yet is not the team's call, so it costs nothing.
  const spent = requests.filter(
    (r) => r.status !== "closed" && r.status !== "awaiting-backer" && r.upheld !== true,
  ).length;
  return { total, spent, left: Math.max(0, total - spent) };
}

export interface RaiseArgs {
  id: string;
  seasonId: string;
  entry: Entry;
  period: number;
  raisedById: string;
  secondedById?: string;
  /** The rule the entry is said to break. */
  ground?: BunkerGround;
  grounds: string;
  raisedAt: string;
  /** Who is still in the season, with their tribe. */
  inPlay: { id: string; tribeId?: string }[];
  /** True once the tribes are one. After the merge a seconder is any two remaining players. */
  merged: boolean;
  /** Requests this team has already raised this season. */
  existing?: BunkerRequest[];
  total?: number;
  /** Played inside each tribe, so it is your own tribe's entries you can question. See `isFenced`. */
  insideTribe?: boolean;
  /** When requests about this challenge stop: its period's council. See `bunkerClosesAt`. */
  closesAt?: string;
}

/** The ask, before anybody has backed it. */
export type AskArgs = Omit<RaiseArgs, "secondedById"> & { ground: BunkerGround };

const refuse = (reason: BunkerRefusal): BunkerCheck => ({
  ok: false,
  reason,
  message: REFUSAL_MESSAGES[reason],
});

/** Everything bar the seconder, which is checked when there is one. */
function checkAll(args: RaiseArgs, needSeconder: boolean): BunkerCheck {
  if (needSeconder) {
    if (!args.secondedById) return refuse("no-seconder");
    if (args.secondedById === args.raisedById) return refuse("seconder-is-raiser");
  }

  const raiser = args.inPlay.find((p) => p.id === args.raisedById);
  if (!raiser) return refuse("raiser-not-in-play");
  if (needSeconder) {
    const seconder = args.inPlay.find((p) => p.id === args.secondedById);
    if (!seconder) return refuse("seconder-not-in-play");
    // Pre-merge the request belongs to a tribe. After it, any two of the
    // remaining players are the team: same spirit, which is that it is never one
    // person's whinge.
    if (!args.merged && raiser.tribeId !== seconder.tribeId) return refuse("not-the-same-team");
  }

  if (args.entry.playerId === args.raisedById || args.entry.playerId === args.secondedById) {
    return refuse("own-entry");
  }
  if (!args.merged && args.entry.tribeId) {
    const own = args.entry.tribeId === raiser.tribeId;
    if (own && !args.insideTribe) return refuse("own-tribe-entry");
    if (!own && args.insideTribe) return refuse("other-tribe-entry");
  }

  if (args.entry.status === "struck" || args.entry.status === "missed") {
    return refuse("entry-not-scorable");
  }
  if (args.closesAt && Date.parse(args.raisedAt) >= Date.parse(args.closesAt)) {
    return refuse("too-late");
  }
  const others = (args.existing ?? []).filter((r) => r.id !== args.id);
  if (others.some((r) => r.entryId === args.entry.id && r.status !== "closed")) {
    return refuse("already-raised");
  }
  if (bunkerAllowance(others, args.total).left <= 0) return refuse("none-left");

  return { ok: true };
}

export function checkRequest(args: RaiseArgs): BunkerCheck {
  return checkAll(args, true);
}

/** Can this player ask? The same rules, bar the second player, who comes next. */
export function checkAsk(args: AskArgs): BunkerCheck {
  return checkAll(args, false);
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
      ground: args.ground,
      grounds: args.grounds,
      status: "open",
      votes: [],
      raisedAt: args.raisedAt,
      backedAt: args.raisedAt,
    },
  };
}

/**
 * One player asks. Nothing goes to the host until somebody else backs it, and
 * nothing is spent until then either.
 */
export function askBunker(args: AskArgs): { request?: BunkerRequest; check: BunkerCheck } {
  const check = checkAsk(args);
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
      tribeId: args.merged ? undefined : raiser?.tribeId,
      ground: args.ground,
      grounds: args.grounds,
      status: "awaiting-backer",
      votes: [],
      raisedAt: args.raisedAt,
    },
  };
}

export interface BackArgs {
  backerId: string;
  entry: Entry;
  inPlay: { id: string; tribeId?: string }[];
  merged: boolean;
  /** The team's requests this season, this one included or not. */
  existing: BunkerRequest[];
  total?: number;
  backedAt: string;
  closesAt?: string;
  insideTribe?: boolean;
}

/**
 * A second player backs the ask, and it goes up. Every rule is checked again
 * with the backer in it and at the time of backing, because a day may have
 * passed and the team may have spent its last request in the meantime.
 */
export function backRequest(
  request: BunkerRequest,
  args: BackArgs,
): { request?: BunkerRequest; check: BunkerCheck } {
  if (request.status !== "awaiting-backer") return { check: refuse("not-waiting") };
  const check = checkRequest({
    id: request.id,
    seasonId: request.seasonId,
    entry: args.entry,
    period: request.period,
    raisedById: request.raisedById,
    secondedById: args.backerId,
    ground: request.ground,
    grounds: request.grounds,
    raisedAt: args.backedAt,
    inPlay: args.inPlay,
    merged: args.merged,
    existing: args.existing,
    total: args.total,
    closesAt: args.closesAt,
    insideTribe: args.insideTribe,
  });
  if (!check.ok) return { check };
  return {
    check,
    request: { ...request, secondedById: args.backerId, backedAt: args.backedAt, status: "open" },
  };
}

/** Whoever asked can take it back while it waits. Once it is backed it is the team's. */
export function withdrawRequest(
  request: BunkerRequest,
  byId: string,
): { request: BunkerRequest; ok: boolean } {
  if (request.status !== "awaiting-backer" || request.raisedById !== byId) return { request, ok: false };
  return { request: { ...request, status: "closed" }, ok: true };
}

/** Requests about a challenge stop when its period's council starts. */
export function bunkerClosesAt(
  periods: { index: number; council?: { at: string } }[],
  periodIndex: number,
): string | undefined {
  return periods.find((p) => p.index === periodIndex)?.council?.at;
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

/**
 * The host's first call on a request, as the server makes it. The stamp check
 * above, with the twist read from the entry's own checks, and one more rule: a
 * complaint about the brief itself is something no stamp can show, so a sound
 * stamp sends it to the panel rather than settling it.
 */
export function hostCallFor(
  request: Pick<BunkerRequest, "ground">,
  entry: Entry,
  instance: ChallengeInstance,
  options: { gpsExpected?: boolean } = {},
): HostCall {
  const twist = entry.autoChecks?.find((c) => c.name === "twist")?.verdict;
  const twistMet = twist === "pass" ? true : twist === "fail" ? false : undefined;
  const call = hostFirstCall(entry, instance, { gpsExpected: options.gpsExpected, twistMet });
  if (call === "stands" && request.ground && FOR_THE_PANEL.includes(request.ground)) return "unclear";
  return call;
}

/** Record the host's call. A clear call settles it; anything else goes to the panel. */
export function applyHostCall(request: BunkerRequest, call: HostCall, at?: string): BunkerRequest {
  if (call === "unclear") {
    return { ...request, hostCall: call, status: "with-panel", sentToPanelAt: at };
  }
  return {
    ...request,
    hostCall: call,
    status: "settled",
    verdict: call,
    upheld: call === "struck",
    settledAt: at,
  };
}

/**
 * The stamp could not settle it and fewer than three are out, so there is no
 * panel to send it to. The entry stands: the burden is on the team that raised
 * it, the same as a tie, and a dispute is settled before council rather than
 * held over until a panel exists. The request is spent, as any that is not
 * upheld is.
 */
export function settleWithoutPanel(request: BunkerRequest, at: string): BunkerRequest {
  return {
    ...request,
    status: "settled",
    verdict: "stands",
    upheld: false,
    noPanel: true,
    settledAt: at,
  };
}

/**
 * Is it time for the panel to rule? Once everybody on it has voted, after its
 * full day, or when council starts, whichever comes first.
 */
export function panelShouldRule(
  request: BunkerRequest,
  panel: string[],
  nowMs: number,
  closesAt?: string,
): boolean {
  if (request.status !== "with-panel") return false;
  const voted = new Set(request.votes.map((v) => v.voterId));
  if (panel.length > 0 && panel.every((id) => voted.has(id))) return true;
  const from = Date.parse(request.sentToPanelAt ?? request.backedAt ?? request.raisedAt);
  if (nowMs >= from + PANEL_HOURS * 3_600_000) return true;
  return closesAt !== undefined && nowMs >= Date.parse(closesAt);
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
export function rulePanel(request: BunkerRequest, at?: string): BunkerRequest {
  const struck = request.votes.filter((v) => v.verdict === "struck").length;
  const stands = request.votes.filter((v) => v.verdict === "stands").length;
  const verdict: BunkerVerdict = struck > stands ? "struck" : "stands";
  return { ...request, status: "settled", verdict, upheld: verdict === "struck", settledAt: at };
}

/** Plain English for the host to present. The host announces it and never decides it. */
export function verdictSummary(request: BunkerRequest): string {
  if (request.status !== "settled" || !request.verdict) return "The bunker has not ruled yet.";
  const outcome = request.verdict === "struck" ? "The entry does not count." : "The entry stands.";

  if (request.noPanel) {
    return "The stamp could not settle it and there is no panel yet, so the entry stands.";
  }
  if (request.hostCall && request.hostCall !== "unclear") return `The stamp settled it. ${outcome}`;
  if (request.votes.length === 0) return "The panel did not rule, so the entry stands.";

  const forIt = request.votes.filter((v) => v.verdict === request.verdict).length;
  const against = request.votes.length - forIt;
  if (forIt === against) return `The panel split ${forIt} apiece, so the entry stands.`;
  return `The panel ruled ${forIt} to ${against}. ${outcome}`;
}

/**
 * Where a case is up to, in words both sides can read. While the panel sits it
 * says how many have ruled and never which way: nobody gets to lobby the
 * stragglers.
 */
export function bunkerStage(request: BunkerRequest, panelSize: number): string {
  switch (request.status) {
    case "awaiting-backer":
      return request.tribeId
        ? "Waiting for somebody else on the team to back it."
        : "Waiting for a second player to back it.";
    case "open":
      return "With the host. The stamp is being checked.";
    case "with-panel":
      return `With the panel. ${request.votes.length} of ${panelSize} have ruled.`;
    case "settled":
      return verdictSummary(request);
    case "closed":
      return "Withdrawn before anybody backed it.";
  }
}

export type CaseRole = "raising" | "answering" | "panel" | "onlooker";

/**
 * Which side of a case somebody is on. Before the merge it is tribe against
 * tribe. After it, the two who raised it against the player whose entry it is.
 * Anybody out of the season is on the panel, whatever tribe they used to be in.
 */
export function caseRole(
  request: BunkerRequest,
  entry: Entry,
  viewer: { id: string; tribeId?: string },
  panel: string[],
): CaseRole {
  if (panel.includes(viewer.id)) return "panel";
  if (request.tribeId) {
    // Played inside one tribe, both sides of it are in the same tribe.
    if (viewer.id === entry.playerId) return "answering";
    if (viewer.tribeId === request.tribeId) return "raising";
    if (entry.tribeId && viewer.tribeId === entry.tribeId) return "answering";
    return "onlooker";
  }
  if (viewer.id === request.raisedById || viewer.id === request.secondedById) return "raising";
  if (viewer.id === entry.playerId) return "answering";
  return "onlooker";
}
