/**
 * Two of the challenges that are made of the other players: what they wrote, and who
 * they want gone. What they said is in `whosaid.ts`. Pure, and the same whether the people
 * are real or pretend.
 */
/** Three favourites, and what each is worth. */
export const CAPTION_POINTS = [3, 2, 1];

/**
 * Best Caption. Each ballot is a voter's favourites, best first. A vote for your own
 * caption counts for nothing, and neither does the same caption twice.
 */
export function captionScores(writerIds: string[], ballots: Record<string, string[]>): Record<string, number> {
  const scores = Object.fromEntries(writerIds.map((id) => [id, 0]));
  for (const [voterId, picks] of Object.entries(ballots)) {
    const fair = [...new Set(picks)].filter((id) => id !== voterId && id in scores);
    fair.slice(0, CAPTION_POINTS.length).forEach((id, i) => (scores[id] += CAPTION_POINTS[i]));
  }
  return scores;
}

/** Why a caption can't go in, in words for the player, or null when it can. */
export function captionProblem(text: string, twistId: string | undefined, playerNames: string[]): string | null {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "Write something first.";
  if (twistId === "A71-t1" && words.length > 6) return `Six words at most. That is ${words.length}.`;
  if (twistId === "A71-t2") {
    const said = words.map((w) => w.toLowerCase().replace(/[^a-z]/g, "").replace(/s$/, ""));
    const named = playerNames.find((n) => said.includes(n.toLowerCase().replace(/s$/, "")));
    if (named) return `No naming another player. Take out ${named}.`;
  }
  return null;
}

/** Who's the Target. How long everybody gets to talk, and to settle on a name. */
export const TARGET_MS = 60 * 60_000;

/** How many times you may change your mind, when the twist puts a limit on it. */
export const TARGET_CHANGES = 1;

/** How many people picked each player. A pick for yourself, or for nobody in it, counts for nothing. */
export function targetCounts(playerIds: string[], picks: Record<string, string>): Record<string, number> {
  const counts = Object.fromEntries(playerIds.map((id) => [id, 0]));
  for (const [pickerId, id] of Object.entries(picks)) if (id !== pickerId && id in counts) counts[id] += 1;
  return counts;
}

/**
 * Who starts tribal council with a vote already against them: whoever was picked most.
 * A tie puts one on each of them. Nobody, if nobody picked anybody.
 */
export function targeted(counts: Record<string, number>): string[] {
  const most = Math.max(0, ...Object.values(counts));
  return most === 0 ? [] : Object.keys(counts).filter((id) => counts[id] === most);
}
