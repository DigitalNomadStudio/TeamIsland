/**
 * What the host channel says at each step of the finale. Plain facts in plain
 * words, so it is never left to a model, and the finale screen and the host
 * channel say it the same way. The prize and the sponsor are only ever what the
 * organiser typed at setup.
 */
import { getHost, hostLines } from "@/modules/host";
import type { Season } from "@/modules/game-core";

export interface FinaleNews {
  headline: string;
  body: string;
}

const spoken = (names: string[]) => names.join(", ").replace(/, ([^,]*)$/, " and $1");
const COUNT_WORDS = ["", "one", "two", "three"];

export function finaleOpenNews(finalistNames: string[]): FinaleNews {
  const count = COUNT_WORDS[finalistNames.length] ?? String(finalistNames.length);
  return {
    headline: "The finale is open",
    body: `The last ${count} are ${spoken(finalistNames)}. Each of them has a word for the jury, and then the jury picks the winner.`,
  };
}

export function juryVoteNews(): FinaleNews {
  return {
    headline: "The jury is voting",
    body: "One vote each, and nobody sees it until it is read out. Keep the finale open: the votes are read there, live.",
  };
}

/** The prize line, or nothing if the organiser did not set one. */
export function prizeLine(season: Pick<Season, "setup">): string | null {
  const prize = season.setup.prize?.trim();
  const sponsor = season.setup.sponsor?.trim();
  if (!prize && !sponsor) return null;
  if (prize && sponsor) return `The prize is ${prize}, with thanks to ${sponsor}.`;
  if (prize) return `The prize is ${prize}.`;
  return `With thanks to ${sponsor}.`;
}

export function winnerNews(season: Pick<Season, "setup">, winnerName: string): FinaleNews {
  const host = getHost(season.setup.hostId);
  const said = hostLines(host, "winner-reveal")[0] ?? "The season is yours.";
  const prize = prizeLine(season);
  return {
    headline: `${winnerName} wins`,
    body: [`${winnerName} has won the season.`, said, prize].filter(Boolean).join(" "),
  };
}
