import { seededOrder } from "@/modules/challenge-engine";

/**
 * The hour of scheming in Who's the Target, for one person trying it alone. Four of the
 * pretend players want something from you, and what you say back changes who they pick.
 * One lies. In a season it is the real chats doing this, and none of it is scripted.
 */
export interface Whisper {
  from: string;
  /** Minutes into the hour. */
  at: number;
  text: string;
  /** What you can say back. Empty when there is nothing to say. */
  replies: string[];
}

/** Who is up to what this time. The same people every time you open it, and different ones when you play again. */
function cast(names: string[], seed: string) {
  const [victim, other, plotter, dealer, warner, asker, liar] = seededOrder(names, `${seed}:cast`);
  return { victim, other, plotter, dealer, warner, asker, liar };
}

export function whispers(names: string[], seed: string): Whisper[] {
  const c = cast(names, seed);
  return [
    { from: c.plotter, at: 4, text: `A few of us are picking ${c.victim}. You in?`, replies: ["I'm in", "Not me"] },
    { from: c.dealer, at: 14, text: "You leave me out of it, I leave you out of it. Deal?", replies: ["Deal", "No deals"] },
    { from: c.warner, at: 25, text: `Heads up. ${c.liar} has been saying your name.`, replies: ["I owe you one", "So what?"] },
    { from: c.asker, at: 36, text: `I can't decide. ${c.victim} or ${c.other}?`, replies: [c.victim, c.other] },
    { from: c.liar, at: 47, text: "I would never pick you. You know that.", replies: [] },
  ];
}

/** Who everybody else picks. `said` is your answer to each of them, by name. No answer is a no. */
export function demoPicks(me: string, names: string[], seed: string, said: Record<string, string>): Record<string, string> {
  const c = cast(names, seed);
  return {
    [c.victim]: c.plotter,
    [c.other]: c.victim,
    [c.plotter]: said[c.plotter] === "I'm in" ? c.victim : me,
    [c.dealer]: said[c.dealer] === "Deal" ? c.other : me,
    [c.warner]: said[c.warner] === "I owe you one" ? c.victim : me,
    [c.asker]: said[c.asker] ?? me,
    [c.liar]: me,
  };
}
