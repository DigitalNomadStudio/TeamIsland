/**
 * The news a week's challenges make: which tribe is going to council, and who cannot
 * be named when it gets there. Plain facts in plain words, so it is never left to a
 * model, and the host channel and the challenge screen say it the same way.
 */
export interface WeekNews {
  headline: string;
  body: string;
}

export interface WeekNewsInput {
  /** Tribe against tribe only. Names, not ids. */
  loser?: string;
  winner?: string;
  /** The names of whoever is safe, once that is settled. Left off while it is still to play for. */
  safe?: string[];
  /** When the quick-fire that decides it opens, in the island's own time. */
  safetyOpens?: string;
}

const spoken = (names: string[]) => names.join(", ").replace(/, ([^,]*)$/, " and $1");

/** Who lost the big one. Null when nobody did: after the merge there is no tribe to lose. */
export function tribeNews(input: WeekNewsInput): WeekNews | null {
  const { loser, winner, safe, safetyOpens } = input;
  if (!loser || !winner) return null;
  const won = `${winner} won the challenge, so nobody in ${winner} can be voted out this week.`;
  if (safe) return { headline: `${loser} goes to council`, body: `${won} ${safetyNews(input).body}` };
  return {
    headline: `${loser} goes to council`,
    body: `${won} ${loser}, one of you can still be safe. Win the quick-fire${safetyOpens ? ` on ${safetyOpens}` : ""} and nobody can name you. ${winner}, you play it too, for a chance at a hidden immunity idol.`,
  };
}

/** Who cannot be named at council. */
export function safetyNews({ loser, safe = [] }: WeekNewsInput): WeekNews {
  const where = loser ? ` in ${loser}` : "";
  if (safe.length === 0) {
    return { headline: "Nobody is safe", body: `Nobody${where} got a score in, so anybody${where} can be voted out this week.` };
  }
  return {
    headline: `${spoken(safe)} ${safe.length === 1 ? "is" : "are"} safe`,
    body: `${spoken(safe)} had the best score${where} and can't be voted out this week.`,
  };
}

/** What the winner of a challenge is told, just for them. */
export interface WonNews {
  headline: string;
  body: string;
  /** Left off when winning didn't keep them out of the vote, or it isn't settled yet. */
  safe?: string;
}

/**
 * The fuss made of whoever won. Never says somebody is safe on the strength of a top
 * score alone: before the merge the best score in the losing tribe can still be voted
 * out, so `safe` is the week's own answer. "self" is safe by their own score, "tribe"
 * because their tribe isn't going to council.
 */
export function wonNews(input: {
  challenge: string;
  top: boolean;
  safe: "self" | "tribe" | null;
  /** Played inside a tribe, so what they won is their own tribe's prize and nothing wider. */
  inside?: { tribe: string; puzzle: boolean };
}): WonNews | null {
  const { challenge, top, safe, inside } = input;
  if (inside) {
    if (safe !== "self" && !inside.puzzle) return null;
    return {
      headline: safe === "self" ? "You're safe!" : "You get the secret puzzle!",
      body: `You had the best score in ${inside.tribe} in ${challenge}.`,
      safe:
        safe === "self"
          ? "You can't be voted out at the next council."
          : "You get one go at a secret puzzle. Solve it and you have a hidden immunity idol.",
    };
  }
  if (!top && safe !== "self") return null;
  return {
    headline: top ? "You won!" : "You're safe!",
    body: top ? `You are the winner of ${challenge}.` : `You had the best score in your tribe in ${challenge}.`,
    ...(safe === "self" ? { safe: "You can't be voted out at the next council." } : {}),
    ...(safe === "tribe" ? { safe: "Your tribe isn't going to council, so you can't be voted out." } : {}),
  };
}

/**
 * Who got the go at the secret puzzle, for the winning tribe's own chat. It says there is
 * a puzzle and who has it. It can't say how it went, because nobody but them finds out.
 */
export function puzzleNews(input: { tribe: string; name?: string }): WeekNews {
  const { tribe, name } = input;
  if (!name) return { headline: "Nobody gets the puzzle", body: `Nobody in ${tribe} got a score in, so there is no secret puzzle this week.` };
  return {
    headline: `${name} gets the secret puzzle`,
    body: `${name} had the best score in ${tribe}, and gets one go at a secret puzzle. Solve it and there's a hidden immunity idol in it. Only ${name} will ever know how it went.`,
  };
}

/** What a challenge is for, said on its opening screen before anybody starts. */
export interface PlayingFor {
  heading: string;
  body: string;
}

/**
 * The same quick-fire is played by both tribes for two different prizes, so it always says
 * which one this player is in it for. Les's call, 23 December 2026.
 */
export function playingFor(input: {
  kind: "tribes" | "safety" | "puzzle";
  mine: string;
  other: string;
  /** Totals are added up. Everything else is averaged. */
  total?: boolean;
  /** Buried Treasure: one map for the whole tribe, so there is no score of your own. */
  bags?: boolean;
}): PlayingFor {
  const { kind, mine, other, total, bags } = input;
  switch (kind) {
    case "tribes":
      return {
        heading: `${mine} against ${other}`,
        body: bags
          ? `You're all on one map. The first tribe to find every bag wins, or the most bags if nobody does. The tribe that loses goes to council.`
          : `Your score counts for ${mine}. ${
          total ? "Each tribe's best scores are added up." : "Each tribe's best scores are averaged, and somebody who doesn't play can drag that down."
        } The tribe that loses goes to council.`,
      };
    case "safety":
      return {
        heading: "You're playing to be safe at council",
        body: `${mine} is going to council. This one is only between you and the rest of ${mine}. The best score can't be voted out.`,
      };
    case "puzzle":
      return {
        heading: "You're playing for a chance at a hidden immunity idol",
        body: `${mine} is safe this week. This one is only between you and the rest of ${mine}. The best score gets a secret puzzle, and solving it wins the idol.`,
      };
  }
}
