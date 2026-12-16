/**
 * The weekly twist: what the winning Exile tribe does to the main game.
 *
 * The tribe's best player of the week chooses, so it is one tap and not one more
 * vote. A stand-in until Les settles who picks. If they say nothing by council,
 * nothing happens.
 *
 * The island names the twists and these are the rules behind them. The main game
 * never hears one is coming: the host says it as it lands.
 */
import type { SeasonPlan } from "@/modules/game-core";
import type { Island } from "@/modules/island";
import type { ChosenTwist, TwistChoice } from "./types";

/** The quiet hour starts this long before council, in the thick of the scramble. */
export const QUIET_HOUR_BEFORE_COUNCIL_MS = 3 * 60 * 60_000;
export const QUIET_HOUR_MS = 60 * 60_000;

const HOUR = 60 * 60_000;

/** The next period's immunity challenge, which is the one a twist can shorten. */
function nextImmunity(plan: SeasonPlan, period: number) {
  return plan.periods.find((p) => p.index === period + 1)?.challenges.find((c) => c.kind === "immunity");
}

/** What can still be chosen for this period, and by when. Empty once council has started. */
export function twistChoices(island: Island, plan: SeasonPlan, period: number, nowMs: number): TwistChoice[] {
  const council = plan.periods.find((p) => p.index === period)?.council?.at;
  if (!council) return [];
  const out: TwistChoice[] = [];
  for (const t of island.exileTwists) {
    if (t.effect === "early-close") {
      const next = nextImmunity(plan, period);
      if (next) out.push({ ...t, hitsAt: next.opensAt, chooseBy: council });
    } else if (t.effect === "quiet-hour") {
      const from = new Date(Date.parse(council) - QUIET_HOUR_BEFORE_COUNCIL_MS).toISOString();
      out.push({ ...t, hitsAt: from, chooseBy: from });
    } else {
      out.push({ ...t, hitsAt: council, chooseBy: council });
    }
  }
  return out.filter((t) => nowMs < Date.parse(t.chooseBy));
}

/** Choose one. Once only, by the one player who won it. */
export function chooseTwist(args: {
  choices: TwistChoice[];
  effect: string;
  playerId: string;
  chooserId: string;
  already?: ChosenTwist;
  at: string;
}): { ok: true; twist: ChosenTwist } | { ok: false; message: string } {
  if (args.already) return { ok: false, message: "That is done. One twist a week, and it has been chosen." };
  if (args.playerId !== args.chooserId) {
    return { ok: false, message: "The winning tribe's best player of the week chooses this one." };
  }
  const choice = args.choices.find((c) => c.effect === args.effect);
  if (!choice) return { ok: false, message: "Too late for that one." };
  return { ok: true, twist: { ...choice, chosenBy: args.playerId, chosenAt: args.at } };
}

/**
 * Close the next immunity challenge a third early, to the hour. The plan is the
 * one place a deadline lives until a challenge opens, so changing it here moves
 * it everywhere. Exile Island does the same challenge, so it costs them too.
 */
export function closeEarly(plan: SeasonPlan, period: number): SeasonPlan {
  const next = nextImmunity(plan, period);
  if (!next) return plan;
  const opens = Date.parse(next.opensAt);
  const hours = Math.round(((Date.parse(next.deadlineAt) - opens) * (2 / 3)) / HOUR);
  const deadlineAt = new Date(opens + Math.max(1, hours) * HOUR).toISOString();
  return {
    ...plan,
    periods: plan.periods.map((p) =>
      p.index !== period + 1
        ? p
        : { ...p, challenges: p.challenges.map((c) => (c.kind === "immunity" ? { ...c, deadlineAt } : c)) },
    ),
  };
}

/** Is the main game in its quiet hour at this moment? */
export function chatsAreQuiet(twist: Pick<ChosenTwist, "effect" | "hitsAt"> | undefined, nowMs: number): boolean {
  if (twist?.effect !== "quiet-hour") return false;
  const from = Date.parse(twist.hitsAt);
  return nowMs >= from && nowMs < from + QUIET_HOUR_MS;
}

/** Time for the host to say it. Calm is never said: nobody should know they were spared. */
export function twistIsDue(twist: ChosenTwist | undefined, nowMs: number): boolean {
  return twist !== undefined && twist.effect !== "calm" && nowMs >= Date.parse(twist.hitsAt);
}

/** What the host says has happened, as it happens. */
export function twistLanded(twist: Pick<ChosenTwist, "effect">): string {
  switch (twist.effect) {
    case "early-close":
      return "This immunity challenge closes a third sooner than it would have.";
    case "quiet-hour":
      return "Tribe, private and alliance chats are shut for the next hour.";
    case "calm":
      return "";
  }
}
