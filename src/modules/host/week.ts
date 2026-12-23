/**
 * The host's week: which duty speaks when, worked out from the season plan,
 * the councils and the clock.
 *
 * Pure, like the planner and the notices. The caller passes the time in and
 * records each beat's `key` as it speaks it, so asking every minute never says
 * anything twice. Nobody types anything: a challenge opening, a deadline
 * coming, a council opening and settling are all the island's own clock.
 *
 * One period, in order:
 *
 * | Duty | When | Where |
 * | --- | --- | --- |
 * | challenge-drop | A challenge opens | The host channel |
 * | deadline-warning | An hour before the deadline, to whoever has no entry | Privately |
 * | immunity-result | Once every entry is scored | The host channel |
 * | recap | An hour before council | The host channel |
 * | council-open | Voting opens | The host channel |
 * | vote-reveal | Voting closes and the reading starts | The council screen |
 * | torch-out | The count settles | The host channel |
 *
 * Exile Island challenges and the return duel are left to the notices for
 * now: the duty that speaks to Exile Island is reserved and not written.
 */
import { ISLAND_TIME_ZONE, type ChallengeKind, type PlayerStatus, type SeasonPeriod } from "@/modules/game-core";
import type { LiveCouncil } from "@/modules/voting";
import type { HostDutyId } from "./duties";
import type { HostFacts } from "./speak";

/** A beat is spoken within this long of its moment. Later than that, the season screen has it. */
export const HOST_STALE_AFTER_MS = 2 * 60 * 60_000;

/** The nudge goes an hour out, because the host's line says an hour. */
export const NUDGE_BEFORE_MS = 60 * 60_000;

/** The recap lands an hour before council, to stir the vote. */
export const RECAP_BEFORE_COUNCIL_MS = 60 * 60_000;

/**
 * Where a line goes. `host-channel` is read by everybody still in; `private`
 * goes to each of `toIds` alone; `council-screen` is read out on the council
 * screen as the votes come in.
 */
export type BeatSurface = "host-channel" | "private" | "council-screen";

export interface HostBeat {
  /** Unique in the season. Whoever speaks it records it, so it goes once. */
  key: string;
  duty: HostDutyId;
  at: string;
  surface: BeatSurface;
  toIds: string[];
  /** What the host is handed for this moment, and nothing else. */
  facts: HostFacts;
  /** Who the line is about, shown beside it, so the line never has to name them. */
  subject?: string;
  /** Not worth saying after this, however recently it fell due: a warning past its deadline. */
  until?: string;
}

/** A challenge once every entry is scored. Supplied by whoever scores it. */
export interface ChallengeResult {
  name: string;
  /** The scoring rule for the challenge type, in plain words. */
  scoringRule: string;
  /** When the last entry was scored. Immunity is announced then. */
  scoredAt: string;
  entries: { playerId: string; score: number; stampOk: boolean }[];
  immuneIds: string[];
  /** Entries worth playing back, a few words each. */
  best?: string[];
}

/** A council as the host sees it: when, who, and who went. Never a ballot. */
export interface HostCouncil {
  id: string;
  openedAt: string;
  /** When the reading began. Unset until voting closes. */
  readingAt?: string;
  /** When the count settled. Unset until it has. */
  settledAt?: string;
  voterIds: string[];
  immuneIds: string[];
  /** How many votes the first reading had. */
  votesRead?: number;
  out: { id: string; to: "Exile Island" | "the jury" }[];
}

export interface HostWeekInput {
  period: Pick<SeasonPeriod, "index" | "label" | "challenges" | "council">;
  players: { id: string; name: string; status: PlayerStatus }[];
  /**
   * Who has an entry in, per challenge (`p3-c0`). Left off when entries are not
   * saved anywhere readable: the nudge says a player's proof is not in, so with
   * no way to know, it is not said.
   */
  submitted?: Record<string, string[]>;
  /** Scored challenges, by the same key. No result, no immunity announcement. */
  results?: Record<string, ChallengeResult>;
  councils: HostCouncil[];
  /** How the last council's count read, for the recap. */
  lastCouncil?: string;
}

const STILL_IN: PlayerStatus[] = ["in", "finalist"];
const HOST_SPEAKS_FOR: ChallengeKind[] = ["immunity", "quick-fire"];

const KIND_NAME: Record<ChallengeKind, string> = {
  immunity: "Immunity challenge",
  "quick-fire": "Quick-fire challenge",
  exile: "Exile Island challenge",
  "return-duel": "Return duel",
};

/** Same key as the notices use, so a challenge is one thing everywhere. */
export function challengeRef(periodIndex: number, i: number): string {
  return `p${periodIndex}-c${i}`;
}

/** A time in the island's own zone, as a player would say it. */
export function islandTime(iso: string): string {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: ISLAND_TIME_ZONE,
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

const shift = (iso: string, ms: number) => new Date(Date.parse(iso) + ms).toISOString();

/** Every beat of the period, in the order they happen. */
export function hostBeats(input: HostWeekInput): HostBeat[] {
  const { period } = input;
  const name = (id: string) => input.players.find((p) => p.id === id)?.name ?? "A player";
  const names = (ids: string[]) => (ids.length > 0 ? ids.map(name).join(", ") : "Nobody");
  /** "Mia and Ned", for a name that is read as part of a sentence. */
  const spoken = (ids: string[]) => ids.map(name).join(", ").replace(/, ([^,]*)$/, " and $1");
  const stillIn = input.players.filter((p) => STILL_IN.includes(p.status)).map((p) => p.id);
  const everyone = input.players.filter((p) => p.status !== "evacuated").map((p) => p.id);
  const beats: HostBeat[] = [];

  period.challenges.forEach((c, i) => {
    if (!HOST_SPEAKS_FOR.includes(c.kind)) return;
    const ref = challengeRef(period.index, i);
    const challenge = KIND_NAME[c.kind];

    beats.push({
      key: `host-drop-${ref}`,
      duty: "challenge-drop",
      at: c.opensAt,
      surface: "host-channel",
      toIds: stillIn,
      facts: {
        Challenge: challenge,
        Deadline: islandTime(c.deadlineAt),
        "Awards immunity": c.awardsImmunity ? "Yes" : "No",
        ...(c.perTribe && c.kind === "immunity"
          ? { "What it decides": "Tribe against tribe. The tribe that loses goes to council" }
          : c.perTribe
            ? { "What it decides": "Who is safe in the tribe going to council. The other tribe plays for a chance at a hidden immunity idol" }
            : {}),
      },
    });

    const submitted = input.submitted?.[ref];
    const nudgeAt = Date.parse(c.deadlineAt) - NUDGE_BEFORE_MS;
    const notIn = submitted ? stillIn.filter((id) => !submitted.includes(id)) : [];
    if (notIn.length > 0 && nudgeAt > Date.parse(c.opensAt)) {
      beats.push({
        key: `host-nudge-${ref}`,
        duty: "deadline-warning",
        at: new Date(nudgeAt).toISOString(),
        until: c.deadlineAt,
        surface: "private",
        toIds: notIn,
        facts: { Challenge: challenge, "Time left": "One hour", "This player has entered": "No" },
      });
    }

    const result = input.results?.[ref];
    if (c.awardsImmunity && result) {
      const scored = [...result.entries].sort((a, b) => b.score - a.score);
      beats.push({
        key: `host-immunity-${ref}`,
        duty: "immunity-result",
        // Never before the deadline, whatever the scorer says.
        at: Date.parse(result.scoredAt) > Date.parse(c.deadlineAt) ? result.scoredAt : c.deadlineAt,
        surface: "host-channel",
        toIds: stillIn,
        facts: {
          Challenge: result.name,
          "Scoring rule": result.scoringRule,
          Scores:
            scored
              .map((e) => `${name(e.playerId)} ${e.stampOk ? e.score : "(stamp failed, with the bunker, not scored)"}`)
              .join("; ") || "No entries",
          "Immunity won by": names(result.immuneIds),
          ...(result.best && result.best.length > 0 ? { "Best entries": result.best.join("; ") } : {}),
        },
      });
    }
  });

  const council = period.council;
  if (council) {
    const ranHere = period.challenges
      .map((c, i) => ({ c, result: input.results?.[challengeRef(period.index, i)] }))
      .filter((x) => x.result);
    const immune = [...new Set(ranHere.flatMap((x) => x.result?.immuneIds ?? []))];
    beats.push({
      key: `host-recap-p${period.index}`,
      duty: "recap",
      at: shift(council.at, -RECAP_BEFORE_COUNCIL_MS),
      surface: "host-channel",
      toIds: everyone,
      facts: {
        Period: period.label,
        "Challenge results":
          ranHere.map((x) => `${x.result?.name}: immunity to ${names(x.result?.immuneIds ?? [])}`).join("; ") ||
          "Not scored yet",
        "Immunity held by": names(immune),
        "Last council": input.lastCouncil ?? "None yet this season",
        "Torches going out tonight": String(council.eliminations),
        // Chat activity is never handed here: see the recap duty and docs/chat-safety.md.
        Chats: "Not handed to the host",
      },
    });
  }

  const tonight = [...input.councils].sort((a, b) => Date.parse(a.openedAt) - Date.parse(b.openedAt));
  if (tonight.length > 0) {
    beats.push({
      key: `host-council-p${period.index}`,
      duty: "council-open",
      at: tonight[0].openedAt,
      surface: "host-channel",
      toIds: [...new Set(tonight.flatMap((c) => c.voterIds))],
      facts: {
        "At council": names([...new Set(tonight.flatMap((c) => c.voterIds))]),
        "Immunity held by": names([...new Set(tonight.flatMap((c) => c.immuneIds))]),
        "Torches going out tonight": String(period.council?.eliminations ?? tonight.length),
      },
    });
  }
  for (const c of tonight) {
    if (c.readingAt) {
      beats.push({
        key: `host-reading-${c.id}`,
        duty: "vote-reveal",
        at: c.readingAt,
        surface: "council-screen",
        toIds: everyone,
        facts: { "Votes to read": String(c.votesRead ?? 0) },
      });
    }
    if (c.settledAt && c.out.length > 0) {
      beats.push({
        key: `host-torch-${c.id}`,
        duty: "torch-out",
        at: c.settledAt,
        surface: "host-channel",
        toIds: everyone,
        facts: {
          Out: names(c.out.map((o) => o.id)),
          "Headed to": [...new Set(c.out.map((o) => o.to))].join(" and "),
          Period: period.label,
        },
        subject: spoken(c.out.map((o) => o.id)),
      });
    }
  }

  return beats.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** The beats due at `nowMs`: their moment has come and they have not gone stale. */
export function dueHostBeats(input: HostWeekInput, nowMs: number): HostBeat[] {
  return hostBeats(input).filter((b) => {
    const at = Date.parse(b.at);
    return at <= nowMs && nowMs < at + HOST_STALE_AFTER_MS && (!b.until || nowMs < Date.parse(b.until));
  });
}

/** A live council document, as the host needs to see it. */
export function hostCouncilFrom(
  live: Pick<LiveCouncil, "council" | "closesAt" | "timing" | "openedAt" | "readingAt" | "settledAt" | "outcome" | "reveal" | "rounds">,
  outTo: "Exile Island" | "the jury",
): HostCouncil {
  const c = live.council;
  const firstReading = live.rounds[0]?.revealed.length ?? (live.reveal?.round === 0 ? live.reveal.total : undefined);
  return {
    id: c.id,
    // Older documents have no stamp; the planned time is the next best.
    openedAt: live.openedAt ?? c.at,
    readingAt: live.readingAt,
    settledAt: live.settledAt,
    voterIds: c.voterIds,
    immuneIds: c.immuneIds,
    votesRead: firstReading,
    out: (live.outcome?.outIds ?? []).map((id) => ({ id, to: outTo })),
  };
}
