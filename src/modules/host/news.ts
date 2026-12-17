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
    body: `${won} ${loser}, one of you can still be safe. Win the quick-fire${safetyOpens ? ` on ${safetyOpens}` : ""} and nobody can name you.`,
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
