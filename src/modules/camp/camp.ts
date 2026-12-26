/**
 * What Camp says, from what is going on. Pure: the caller passes the time in.
 */
import {
  calendarEvents,
  eventWords,
  type CalendarEvent,
  type ChallengeKind,
  type Player,
  type Season,
  type Tribe,
} from "@/modules/game-core";
import type { RoomKind, RoomMembership, RoomStatus } from "@/modules/messaging";
import type { CampCard, CampChallenge, CampCouncil, CampNews, CampNext, CampSide, CampStage, CampTribe } from "./types";

/** How long an open challenge nobody has played yet is still called new. */
export const NEW_FOR_MS = 12 * 60 * 60_000;

/** A council whose time has come but which the island's clock hasn't opened yet. */
export const OPENING_MS = 30 * 60_000;

/** Camp was open on their phone this recently, so they count as being there. */
export const HERE_FOR_MS = 60_000;

/** The room that is home, for wherever somebody is in the season. The closest one first. */
const HOME: RoomKind[] = ["exile-tribe", "exile", "jury", "tribe"];

/** The one room where this person's own people talk. Never one they can only read. */
export function homeRoom<M extends Pick<RoomMembership, "kind" | "access"> & { status: RoomStatus }>(rooms: M[]): M | undefined {
  const mine = rooms.filter((m) => m.status === "open" && m.access === "write");
  return HOME.flatMap((kind) => mine.filter((m) => m.kind === kind))[0];
}

export function isHere(atCampAt: string | undefined, nowMs: number): boolean {
  return !!atCampAt && nowMs - Date.parse(atCampAt) < HERE_FOR_MS;
}

export function campSide(player: Pick<Player, "status"> | undefined): CampSide {
  switch (player?.status) {
    case "in":
    case "finalist":
    case "winner":
      return "in";
    case "exile":
      return "exile";
    case "jury":
      return "jury";
    default:
      return "watching";
  }
}

export function campStage(season: Pick<Season, "status" | "split">, finaleOpen: boolean): CampStage {
  if (season.status === "complete" || season.status === "abandoned") return "over";
  if (season.status === "draft" || season.status === "inviting") return "lounge";
  if (season.status === "final" || finaleOpen) return "finale";
  // A season from before there was a split on record has its tribes already.
  return season.split && season.split.stage !== "revealed" ? "tribes" : "running";
}

/** The return duel is Exile Island's secret, and so is a challenge only they play. */
export function maySee(kind: ChallengeKind | undefined, side: CampSide): boolean {
  return side === "exile" || (kind !== "return-duel" && kind !== "exile");
}

function challengeCard(c: CampChallenge, nowMs: number): CampCard {
  const played = c.field ? `${c.field.done} of ${c.field.of} have had a go.` : undefined;
  const base = {
    id: c.id,
    title: c.partTwo ? `${c.name}, part two` : c.name,
    badge: { kind: c.kind, perTribe: c.perTribe && !c.exile },
    path: `/challenges/${c.id}`,
  };
  if (c.yourTurn) {
    const fresh = nowMs - Date.parse(c.opensAt) < NEW_FOR_MS;
    return {
      ...base,
      kicker: c.partTwo ? "Part two is open" : fresh ? "New challenge" : "Still waiting for you",
      body: c.prize,
      yourTurn: true,
      until: { at: c.closesAt, words: "left to play" },
      button: "Play it now",
    };
  }
  return {
    ...base,
    kicker: c.field ? "You've had your go" : "On now",
    body: [played, c.partOne ? "Come back for part two." : "The results land here when it closes."].filter(Boolean).join(" "),
    yourTurn: false,
    until: { at: c.closesAt, words: c.partOne ? "until part two" : "until the results" },
    button: "See how it's going",
  };
}

function councilCard(c: CampCouncil): CampCard {
  const who = c.tribe ? `${c.tribe} is at council` : "Everybody is at council";
  const base = { id: "council", path: "/council", kicker: c.revote ? "A tie at council" : "Tribal council" };
  if (c.stage === "opening") {
    return { ...base, title: "Council is about to start", yourTurn: c.canVote, button: "Go to council" };
  }
  if (c.stage === "reading") {
    return { ...base, title: "The votes are being read", body: `${who}.`, yourTurn: true, button: "Watch it live" };
  }
  const until = c.closesAt ? { at: c.closesAt, words: "until the votes are read" } : undefined;
  if (c.canVote && !c.voted) {
    return {
      ...base,
      title: c.revote ? "Vote again" : "Cast your vote",
      body: "Nobody sees who you voted for.",
      yourTurn: true,
      until,
      button: "Go and vote",
    };
  }
  return {
    ...base,
    title: c.voted ? "Your vote is in" : who,
    body: "Watch the votes read out, one at a time.",
    yourTurn: false,
    until,
    button: "Go to council",
  };
}

export interface CardsInput {
  stage: CampStage;
  side: CampSide;
  challenges: CampChallenge[];
  councils: CampCouncil[];
  /** They won the go at the secret puzzle and it is still waiting. Nobody else's Camp says so. */
  puzzle: boolean;
  /** The last ones are standing and the finale can open. */
  finaleReady: boolean;
  /** Whether the tribes are still being picked by captains, one at a time. */
  picking?: boolean;
  /** Everybody is digging for their bandana. */
  digging?: boolean;
  winner?: string;
  nowMs: number;
}

/** What is on now. Whatever is waiting on this player comes first, soonest to close at the top. */
export function campCards(input: CardsInput): CampCard[] {
  const { stage, nowMs } = input;
  if (stage === "lounge") {
    return [
      {
        id: "lounge",
        kicker: "Not long now",
        title: "Everybody is in the departure lounge",
        body: "Camp opens when the season starts.",
        yourTurn: false,
        path: "/departure-lounge",
        button: "Go to the lounge",
      },
    ];
  }
  if (stage === "tribes") {
    return [
      {
        id: "tribes",
        kicker: "The season has started",
        title: input.digging ? "Dig up your bandana" : input.picking ? "The captains are picking" : "The tribes are being sorted",
        yourTurn: true,
        path: "/tribes",
        button: input.digging ? "Go to the beach" : input.picking ? "Watch the pick" : "Go to the tribes",
      },
    ];
  }
  if (stage === "over" || stage === "finale") {
    const over = stage === "over";
    return [
      {
        id: "finale",
        kicker: "The finale",
        title: over ? (input.winner ? `${input.winner} won the season` : "The season is over") : "The finale is on",
        body: over ? undefined : "The last ones standing face the jury.",
        yourTurn: !over,
        path: "/finale",
        button: over ? "See how it finished" : "Go to the finale",
      },
    ];
  }

  const cards = [...input.councils.map(councilCard), ...input.challenges.map((c) => challengeCard(c, nowMs))];
  if (input.puzzle) {
    cards.unshift({
      id: "puzzle",
      kicker: "Only you can see this",
      title: "You have a secret puzzle",
      body: "One go, five minutes. Solve it and you get a hidden immunity idol.",
      yourTurn: true,
      path: "/idol",
      button: "Go to the puzzle",
    });
  }
  const closing = (c: CampCard) => (c.until ? Date.parse(c.until.at) : 0);
  cards.sort((a, b) => Number(b.yourTurn) - Number(a.yourTurn) || closing(a) - closing(b));
  if (cards.length === 0 && input.finaleReady) {
    cards.push({
      id: "finale",
      kicker: "The last torch has gone out",
      title: "The finale is next",
      body: "It starts when whoever runs the season opens it.",
      yourTurn: false,
      path: "/finale",
      button: "Go to the finale",
    });
  }
  return cards;
}

export interface NextInput {
  /** The calendar as it stands. Plan times unless the caller has better ones. */
  events?: CalendarEvent[];
  season: Pick<Season, "plan" | "merged">;
  side: CampSide;
  nowMs: number;
}

/** How many things ahead Camp shows. */
const AHEAD = 3;

/**
 * What is next, soonest first. Only things that start: a challenge that is on already
 * says for itself when it closes. Never anything this player shouldn't hear is coming.
 */
export function campNext({ events, season, side, nowMs }: NextInput): CampNext[] {
  const ahead = (events ?? calendarEvents(season.plan))
    .filter((e) => e.kind === "opens" || e.kind === "council" || e.kind === "part-two")
    .filter((e) => Date.parse(e.at) > nowMs && maySee(e.challengeKind, side))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .slice(0, AHEAD)
    .map((e): CampNext => ({
      at: e.at,
      words: eventWords(e),
      ...(e.kind === "opens" && e.challengeKind
        ? { badge: { kind: e.challengeKind, perTribe: !!e.perTribe && !season.merged } }
        : {}),
    }));
  if (ahead.length < AHEAD) {
    const at = season.plan.finaleAt;
    ahead.push({ words: "The finale", ...(at && Date.parse(at) > nowMs ? { at } : {}) });
  }
  return ahead;
}

/**
 * Who lost the big challenge. It stops there on purpose: who is safe comes out of the
 * losing tribe's own quick-fire, and that is nobody else's business.
 */
export function bigNews(input: { challenge: string; winner: string; loser: string }): Pick<CampNews, "headline" | "body"> {
  const { challenge, winner, loser } = input;
  return {
    headline: `${winner} won ${challenge}`,
    body: `${loser} is going to council. Nobody in ${winner} can be voted out this week.`,
  };
}

const spoken = (names: string[]) => names.join(", ").replace(/, ([^,]*)$/, " and $1");

export function councilNews(names: string[]): string {
  if (names.length === 0) return "Nobody's torch went out";
  return `${spoken(names)}'s ${names.length === 1 ? "torch is" : "torches are"} out`;
}

/** The newest few, newest first. */
export function campNews(news: CampNews[]): CampNews[] {
  return [...news].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 3);
}

/**
 * The tribes and who is still in each. After the merge it is the one tribe. Somebody
 * who had to leave is left off, because why they went is not everybody's business.
 */
export function campTribes(tribes: Tribe[], players: Player[], meId: string, merged: boolean): CampTribe[] {
  const byId = new Map(players.map((p) => [p.id, p]));
  return tribes
    .filter((t) => !t.exile && !!t.merged === merged)
    .map((t) => {
      const members = t.memberIds.flatMap((id) => {
        const p = byId.get(id);
        return p ? [p] : [];
      });
      const named = (side: (s: CampSide) => boolean) =>
        members.filter((p) => side(campSide(p))).map((p) => ({ id: p.id, name: p.displayName }));
      return {
        id: t.id,
        name: t.name,
        colour: t.colour,
        mine: members.some((p) => p.id === meId),
        in: named((s) => s === "in"),
        out: named((s) => s === "exile" || s === "jury"),
      };
    })
    .sort((a, b) => Number(b.mine) - Number(a.mine));
}
