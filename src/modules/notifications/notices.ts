/**
 * Which notifications are due, worked out from the season and the clock.
 *
 * Pure, like the planner: the caller passes the time in. The sender runs this on
 * every tick and records each notice's key as it goes, so asking twice never
 * sends twice.
 *
 * The words come from the season's host wherever the host has a line for the
 * moment, and every host line is already held to the guardrails by the host
 * module's tests. A notification is the host talking, so it is never the
 * screen's own voice where the host has one.
 */
import { getDuty, getHost, hostLines, type HostDutyId } from "@/modules/host";
import type { ChallengeKind, PlayerStatus } from "@/modules/game-core";
import type { Notice, NoticeInput } from "./types";

/**
 * A notice only goes out within this long of becoming due. A timer that was
 * down for an afternoon must not wake everybody with a stack of stale news.
 */
export const STALE_AFTER_MS = 30 * 60_000;

/** The host's deadline line says an hour, so the warning goes an hour out. */
export const DEADLINE_WARNING_MS = 60 * 60_000;

/** How far ahead of the reading everybody following is told it is coming. */
export const READING_WARNING_MS = 5 * 60_000;

const STILL_IN: PlayerStatus[] = ["in", "finalist"];
const ON_EXILE: PlayerStatus[] = ["exile"];
/** Everybody who still follows the season, wherever they are in it. */
const FOLLOWING: PlayerStatus[] = ["in", "finalist", "exile", "jury"];

/**
 * Who a challenge is for. Exile Island does the same ones as the main game, on a
 * ladder of its own, so those go to both. The return duel is Exile Island's alone,
 * and the main game must not hear it is on.
 */
function challengeAudience(kind: ChallengeKind): PlayerStatus[] {
  return kind === "exile" || kind === "return-duel" ? ON_EXILE : [...STILL_IN, ...ON_EXILE];
}

/** A stable pick among a host's lines, so a replay says the same thing. */
function pick(lines: string[], key: string): string | undefined {
  if (lines.length === 0) return undefined;
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return lines[h % lines.length];
}

function hostSays(hostId: string, duty: HostDutyId, key: string): string {
  return pick(hostLines(getHost(hostId), duty), key) ?? getDuty(duty)?.fallback ?? "";
}

function due(atMs: number, nowMs: number): boolean {
  return atMs <= nowMs && nowMs < atMs + STALE_AFTER_MS;
}

export function dueNotices(input: NoticeInput): Notice[] {
  const { seasonId, nowMs } = input;
  const title = input.seasonName.trim() || "TeamIsland";
  const who = (statuses: PlayerStatus[]) =>
    input.players.filter((p) => statuses.includes(p.status)).map((p) => p.id);
  const out: Notice[] = [];
  const add = (n: Omit<Notice, "title">) => {
    if (n.toIds.length > 0 && n.body) out.push({ ...n, title });
  };

  // Camp is where a new challenge is announced, so that is where the buzz goes.
  const campUrl = `/season/${seasonId}`;
  for (const period of input.plan.periods) {
    period.challenges.forEach((c, i) => {
      const ref = `p${period.index}-c${i}`;
      const audience = who(challengeAudience(c.kind));
      const opens = Date.parse(c.opensAt);
      if (due(opens, nowMs)) {
        const key = `drop-${ref}`;
        add({ key, kind: "challenge-drop", duty: "challenge-drop", body: hostSays(input.hostId, "challenge-drop", key),
          url: campUrl, toIds: audience, at: c.opensAt });
      }
      const warnAt = Date.parse(c.deadlineAt) - DEADLINE_WARNING_MS;
      const submitted = input.submitted?.[ref];
      // Never after the deadline: a calendar pulled forward can land the warning late.
      if (submitted && warnAt > opens && due(warnAt, nowMs) && nowMs < Date.parse(c.deadlineAt)) {
        const key = `deadline-${ref}`;
        add({ key, kind: "deadline-warning", duty: "deadline-warning", body: hostSays(input.hostId, "deadline-warning", key),
          url: campUrl, toIds: audience.filter((id) => !submitted.includes(id)), at: new Date(warnAt).toISOString() });
      }
    });
  }

  for (const d of input.digs ?? []) {
    if (!due(Date.parse(d.at), nowMs)) continue;
    add({ key: `digs-${d.instanceId}-${d.round}`, kind: "more-digs",
      body: "You've got another dig in Buried Treasure. Read the tribe chat first.",
      url: `/season/${seasonId}/challenges/${d.instanceId}`, toIds: d.toIds, at: d.at });
  }

  const councilUrl = `/season/${seasonId}/council`;
  for (const c of input.councils) {
    if (due(Date.parse(c.openedAt), nowMs)) {
      if (c.round === 0) {
        const key = `council-${c.id}`;
        add({ key, kind: "council-open", duty: "council-open", body: hostSays(input.hostId, "council-open", key),
          url: councilUrl, toIds: c.voterIds, at: c.openedAt });
      } else {
        add({ key: `revote-${c.id}-r${c.round}`, kind: "revote-open",
          body: "The count is level. Everybody not tied votes again, and only the tied can be named.",
          url: councilUrl, toIds: c.voterIds, at: c.openedAt });
      }
    }
    // The reading takes about a minute, so a buzz when it starts would arrive
    // after it is over. Everybody following hears five minutes out instead,
    // which is time to put the kettle down. Never who is going: a lock screen
    // that names the result spends the reveal.
    const closes = Date.parse(c.closesAt);
    const soonAt = Math.max(Date.parse(c.openedAt), closes - READING_WARNING_MS);
    // Keyed by the night, not the council: two tribes closing at once is one buzz.
    const soonKey = `reading-p${c.period}-r${c.round}`;
    if (due(soonAt, nowMs) && nowMs < closes && !out.some((n) => n.key === soonKey)) {
      const sameNight = input.councils.filter((x) => x.period === c.period && x.round === c.round);
      const votingNow = c.round > 0 ? sameNight.flatMap((x) => x.voterIds) : [];
      add({ key: soonKey, kind: "reading-soon",
        body: c.round === 0
          ? "Voting closes in five minutes. The votes are read straight after, on every phone."
          : "The count was level and the revote is on. The votes are read when it closes.",
        url: councilUrl, toIds: who(FOLLOWING).filter((id) => !votingNow.includes(id)), at: new Date(soonAt).toISOString() });
    }
  }

  return out;
}
