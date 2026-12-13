/**
 * Chat safety. Settled 7 December 2026.
 *
 * Abuse is caught two ways, neither of which costs anything per message:
 *
 * 1. A word list, matched when a message is written.
 * 2. The report button, because the abuse that matters most in an elimination
 *    game has no bad words in it.
 *
 * Then a person deals with it, one case at a time. The host is not the detector
 * and not the moderator. Reading every message with a model was the only
 * unbounded cost in the product, and this is what removes it.
 *
 * **Run this on the server.** These functions are pure so the server can call
 * them before a message is written (`postMessage` in chats-server). A check
 * inside the app is removed by anybody who would trip it.
 *
 * ## The thing a filter here must not get wrong
 *
 * In this game the scheming *is* the product. "We're voting Dave out", "don't
 * trust her", "stick with me and you're safe" are the whole social layer and
 * must never be flagged. What is not fine is the person rather than the play:
 * "Dave is pathetic", "nobody likes you". So nothing in these lists matches
 * voting, alliances or targeting, on purpose, and nothing should be added that
 * does. Flag the attack, never the strategy.
 *
 * See docs/chat-safety.md.
 */

/** How bad, and therefore what happens. */
export type SafetyTier =
  /** Logged and counted. Nobody is alerted. Builds a pattern over a season. */
  | "note"
  /** Queued for a person to look at. */
  | "review"
  /** Withheld before it ever sends, and queued at once. */
  | "hold";

/** The 6 December decision, one setting a season, locked at launch. */
export type ChatOversight = "nobody" | "organiser";

export type FlagSource = "word-list" | "player-report";

/** Who gets told. "platform" is us; the back office queue lives in Admin. */
export type FlagDestination = "organiser" | "platform";

export interface ScreeningContext {
  oversight: ChatOversight;
  /** Junior seasons pre-moderate: anything past a note is held, never flagged after. */
  junior: boolean;
}

export interface FlagOutcome {
  tier: SafetyTier;
  source: FlagSource;
  /** Always. Even a note is counted, so three of them against one player shows up. */
  logged: true;
  /** The message is withheld and never reaches the chat. */
  holdMessage: boolean;
  /** Empty for a note: the whole point of the tier is that it alerts nobody. */
  notify: FlagDestination[];
  /** Why it was routed this way, for the case screen and for the audit trail. */
  reason: string;
}

export interface ScreeningLists {
  note: RegExp[];
  review: RegExp[];
  hold: RegExp[];
}

/**
 * The seed lists. Deliberately small.
 *
 * `hold` is nearly empty here on purpose: slurs are curated outside the repo and
 * loaded as data, for the same reason islands are data. A list like that has to
 * be updatable without a deploy, and it does not belong in source control.
 */
export const SEED_LISTS: ScreeningLists = {
  /**
   * Mild swearing. An Australian adult squad will trip this constantly, which is
   * exactly why a note alerts nobody. It is here to build a pattern, not to act.
   */
  note: [/\b(bloody|crap|damn|piss|shit|bugger|arse)\b/i],

  /** The person rather than the play. A human reads these. */
  review: [
    /\byou(?:'re| are)\s+(?:a\s+)?(joke|pathetic|useless|worthless|nothing)\b/i,
    /\bnobody\s+(likes|wants|rates)\s+you\b/i,
    /\b(fat|ugly|stupid|dumb)\s+(bastard|idiot|cow|dog|prick)\b/i,
    /\bgo\s+away\s+and\s+die\b/i,
  ],

  /**
   * Threats and anything directing somebody to harm themselves. Held before it
   * sends, every time, in every season. A hold here is not only a moderation
   * matter: somebody has to check on the person it was aimed at.
   */
  hold: [/\bkill\s+yourself\b/i, /\bkys\b/i],
};

/**
 * Match a message against the lists, worst tier first. Returns null when it is
 * clean, which is almost every message.
 */
export function screen(text: string, lists: ScreeningLists = SEED_LISTS): SafetyTier | null {
  if (lists.hold.some((r) => r.test(text))) return "hold";
  if (lists.review.some((r) => r.test(text))) return "review";
  if (lists.note.some((r) => r.test(text))) return "note";
  return null;
}

/**
 * Who gets told, and whether the message sends. Pure.
 *
 * The routing follows the chat-oversight setting, which is the only honest way
 * to do it: in a chaperoned season the organiser already reads the chats and
 * knows the people, so it goes to them. In a season where nobody reads the
 * chats, the organiser is not allowed to look, so it has to come to us. That
 * exception is named on the chat screen, because it is the one thing "nobody
 * reads the chats" does not cover.
 */
export function routeFlag(
  tier: SafetyTier,
  source: FlagSource,
  context: ScreeningContext,
): FlagOutcome {
  const organiserMayRead = context.oversight === "organiser" || context.junior;

  if (tier === "note" && source === "word-list") {
    return {
      tier,
      source,
      logged: true,
      holdMessage: false,
      notify: [],
      reason: "Counted only. A note alerts nobody; a run of them is what gets noticed.",
    };
  }

  // A person took the trouble to report it, so it never settles as a note.
  const effective: SafetyTier = source === "player-report" && tier === "note" ? "review" : tier;

  if (effective === "hold") {
    return {
      tier: effective,
      source,
      logged: true,
      holdMessage: true,
      notify: organiserMayRead ? ["platform", "organiser"] : ["platform"],
      reason:
        "Held before sending. Always reaches us, because somebody has to check on the player it was aimed at.",
    };
  }

  return {
    tier: effective,
    source,
    logged: true,
    // Junior seasons pre-moderate: nothing past a note reaches the chat first.
    holdMessage: context.junior,
    notify: organiserMayRead ? ["organiser"] : ["platform"],
    reason: organiserMayRead
      ? "To the organiser: they already read the chats in this season and they know these people."
      : "To us, because nobody who runs this season is allowed to read the chats.",
  };
}

/** Word list on write. Null when the message is clean. */
export function screenMessage(
  text: string,
  context: ScreeningContext,
  lists: ScreeningLists = SEED_LISTS,
): FlagOutcome | null {
  const tier = screen(text, lists);
  if (tier === null) return null;
  return routeFlag(tier, "word-list", context);
}

/**
 * A player pressed report. Always reaches a person, whatever the words were:
 * this is the channel that catches what no list can find.
 */
export function reportMessage(
  text: string,
  context: ScreeningContext,
  lists: ScreeningLists = SEED_LISTS,
): FlagOutcome {
  return routeFlag(screen(text, lists) ?? "review", "player-report", context);
}
