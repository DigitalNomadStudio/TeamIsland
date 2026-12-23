import type { ChallengeInstance } from "@/modules/challenge-engine";

const WORDS: Record<ChallengeInstance["kind"], string> = {
  immunity: "Immunity",
  "quick-fire": "Quick-fire",
  exile: "Exile Island",
  "return-duel": "Return duel",
};

/** What a challenge is called above its name. Before the merge the big one is for the tribe, and the small one is inside it. */
export function kindWords(kind: ChallengeInstance["kind"], perTribe: boolean): string {
  if (!perTribe) return WORDS[kind];
  return kind === "immunity" ? "Tribe against tribe" : "Inside your tribe";
}
