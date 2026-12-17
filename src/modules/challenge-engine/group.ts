/**
 * Two of the challenges that are made of the other players: what they wrote, and who
 * they took a shot at. What they said is in `whosaid.ts`. Pure, and the same whether the people are real or
 * pretend.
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

/** Secret Allocation. What everybody starts with. */
export const PLATES = 3;
export const SHOTS = 3;

/** How many shots one player may take at another, given the twist. */
export function mostAtOne(twistId?: string): number {
  if (twistId === "A59-t1") return SHOTS - 1;
  if (twistId === "A59-t2") return 1;
  return SHOTS;
}

/** Each shot breaks a plate, until there are none left to break. Shots at yourself miss. */
export function platesLeft(playerIds: string[], shots: Record<string, string[]>): Record<string, number> {
  const left = Object.fromEntries(playerIds.map((id) => [id, PLATES]));
  for (const [shooterId, targets] of Object.entries(shots)) {
    for (const id of targets) if (id !== shooterId && left[id] > 0) left[id] -= 1;
  }
  return left;
}
