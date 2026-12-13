/**
 * The host duty list: every moment the host speaks, what it is handed, what it
 * must produce, and what it must never say. Nineteen of them.
 *
 * Personality is data (`hosts.ts`). Duty is structure (here). Swapping a host is
 * a swap of words and never a new build, which is the rule the islands already
 * follow.
 *
 * Three things every duty carries, and the reasons they are worth the space:
 *
 * - `needs` says whether a line is a judgement call or plain narration. Only
 *   judgement calls have to reach a model, so a season can be costed from this
 *   list before a line of host code is written.
 * - `fallback` is a hand-written line that always ships. The host runs every
 *   night by itself, so a duty with no fallback is a duty that can stall a
 *   season when the model is slow, down, or caught by the guardrails.
 * - `mustNever` is per duty. The rules that apply to every line the host speaks
 *   live in `guardrails.ts`, because a filter is the only thing that actually
 *   stops a model reaching for the wrong words.
 *
 * Chat safety is deliberately not on this list. Settled 7 December 2026: abuse
 * is caught by a word list on write and by the report button, then handled by a
 * person. The host is not the moderator and is not the detector either, which is
 * what takes the one unbounded cost out of a season. A removal still reaches the
 * players through `evacuation`, which already must never say why. See
 * docs/chat-safety.md.
 *
 * See docs/host-duties.md for the spec this file encodes.
 */

export type HostDutyId =
  | "welcome"
  | "tribes-revealed"
  | "challenge-drop"
  | "deadline-warning"
  | "immunity-result"
  | "bunker-first-call"
  | "bunker-verdict"
  | "recap"
  | "council-open"
  | "vote-reveal"
  | "torch-out"
  | "merge"
  | "twist"
  | "idol-clue"
  | "exile-message"
  | "exile-return"
  | "evacuation"
  | "newcomer"
  | "jury-vote"
  | "winner-reveal";

/** Who hears it. The phone stays the private surface; see `bigScreen`. */
export type DutyAudience =
  /** The host channel: everybody still in the season. */
  | "everyone"
  | "one-tribe"
  | "one-player"
  /**
   * Exile Island and the jury, who share a chat and the bunker panel. Reserved:
   * the Exile challenge drop will need it and is not written yet.
   */
  | "the-out";

/**
 * `judgement` has to reach a model: it weighs something and could be wrong.
 * `narration` is dressing up facts the app already holds, so a template does it
 * and a model only makes it better.
 */
export type DutyNeeds = "judgement" | "narration";

export interface HostDuty {
  id: HostDutyId;
  name: string;
  /** When it fires, in plain English. */
  moment: string;
  audience: DutyAudience;
  /** What the host is given. Anything not on this list it must not assume. */
  handed: string[];
  produces: string;
  needs: DutyNeeds;
  /** Beats the paired big screen plays big, from the PRD's big-screen list. */
  bigScreen: boolean;
  mustNever: string[];
  /**
   * Ships when the model cannot be. Deliberately voice-neutral: a plain line
   * that suits any host beats a good line in the wrong host's voice. A host can
   * override one later without touching this list.
   */
  fallback: string;
  /** An open question that has to be answered before this duty can ship. */
  blockedBy?: string;
}

export const HOST_DUTIES: HostDuty[] = [
  {
    id: "welcome",
    name: "Welcome and hand-over",
    moment: "A player finishes onboarding and the Guide hands them to the host",
    audience: "one-player",
    handed: ["Player's display name", "Island", "Season format and length", "Prize"],
    produces: "A short greeting in the host's voice that sets the stakes",
    needs: "narration",
    bigScreen: false,
    mustNever: [
      "Explain the rules. The Guide has just done that and doing it twice wastes the only minute of attention a new player gives us",
      "Promise a prize the organiser did not set",
    ],
    fallback: "Welcome to the island. Your first challenge lands soon.",
  },
  {
    id: "tribes-revealed",
    name: "Tribes revealed",
    moment: "The split lands, however it was decided",
    audience: "everyone",
    handed: ["Both tribe names", "Both bandana colours", "Who is in each"],
    produces: "The reveal, tribe by tribe",
    needs: "narration",
    bigScreen: true,
    mustNever: [
      "Say how the split was decided unless the organiser chose by-challenge. A random or AI-balanced split reads better left alone",
      "Rank the tribes or call one stronger",
    ],
    fallback: "The tribes are set. Check your bandana.",
  },
  {
    id: "challenge-drop",
    name: "Challenge drop",
    moment: "A challenge opens, at its `opensAt`",
    audience: "everyone",
    handed: [
      "Challenge name, type and rules",
      "The twist for the day",
      "Deadline",
      "Whether it awards immunity",
      "Sponsor, if the challenge has one",
    ],
    produces: "The announcement, the twist, and the deadline said plainly",
    needs: "narration",
    bigScreen: true,
    mustNever: [
      "Reveal the twist before the challenge opens. The twist is the whole anti-cheat idea: shown early, entries get pre-made",
      "Soften or reword the deadline. The time is the time",
      "Assume a sport, a ground or a level of fitness",
    ],
    fallback: "A new challenge is open. Read it, then get your proof in before the deadline.",
  },
  {
    id: "deadline-warning",
    name: "Deadline nudge",
    moment: "An hour out from a deadline, to anyone who has not entered",
    audience: "one-player",
    handed: ["Challenge", "Time left", "Whether this player has entered"],
    produces: "A private nudge",
    needs: "narration",
    bigScreen: false,
    mustNever: [
      "Name who has not entered in the host channel. A nudge is private; a public one is a shaming, and it is the fastest way to lose a quiet player",
      "Say how many others have already entered, which leaks the field",
    ],
    fallback: "An hour left on this challenge. Your proof is not in yet.",
  },
  {
    id: "immunity-result",
    name: "Immunity result",
    moment: "After the deadline, once every entry is scored",
    audience: "everyone",
    handed: [
      "Every entry with its stamp and score",
      "The scoring rule for the challenge type",
      "Who won immunity",
      "The best entries to play back",
    ],
    produces: "The result, the reasoning in a sentence, and immunity awarded",
    needs: "judgement",
    bigScreen: true,
    mustNever: [
      "Award immunity on anything but the scoring rule it was handed",
      "Mock an entry. Last place still has to want to play next week",
      "Score an entry whose stamp failed. That is a bunker matter, not a scoring one",
    ],
    fallback: "The scores are in and immunity is settled. Results are on your season screen.",
    blockedBy:
      "What happens when nobody completes a challenge: immunity unawarded, or to the best partial attempt? Open in the PRD",
  },
  {
    id: "bunker-first-call",
    name: "Bunker first call",
    moment: "A team sends an entry to the bunker and a second player backs it",
    audience: "everyone",
    handed: [
      "The entry and its stamp: season, challenge, player, date, time, GPS",
      "The twist that applied",
      "The rule said to be broken",
      "Who raised it and who backed it",
    ],
    produces: "A first call: stands, or does not, with the reason",
    needs: "judgement",
    bigScreen: false,
    mustNever: [
      "Decide anything the stamp cannot show. If it is still unclear the panel rules, and the host says so and stops there",
      "Name who raised it as an individual. A bunker request belongs to the team",
    ],
    fallback: "This entry is with the bunker. The stamp is being checked.",
  },
  {
    id: "bunker-verdict",
    name: "Bunker verdict",
    moment: "The panel of everybody who is out has ruled",
    audience: "everyone",
    handed: ["The entry", "The rule", "The panel's ruling and the count", "Both sides' positions"],
    produces: "The verdict, presented to both sides",
    needs: "narration",
    bigScreen: false,
    mustNever: [
      "Decide it. The panel rules and the host only presents, which is the whole point of having a panel",
      "Disagree with the ruling, hedge it, or explain it away",
      "Say how any one panel member voted",
    ],
    fallback: "The bunker has ruled. Both sides can see the entry, the rule and the verdict.",
  },
  {
    id: "recap",
    name: "The recap",
    moment: "Before council, and at the end of a period",
    audience: "everyone",
    handed: [
      "Challenge results for the period",
      "Who holds immunity",
      "Votes cast at the last council",
      "What the chat-oversight setting is",
      "Chat activity, and only in a chaperoned season. In an unchaperoned one the host is handed none, because it does not read them",
    ],
    produces: "The story of the period, pitched to stir the vote",
    needs: "judgement",
    bigScreen: true,
    mustNever: [
      "Hint at anything it was not handed. In an unchaperoned season the host does not read the chats at all, so the recap is built from results, immunity and votes cast, and that is the whole of it",
      "Name an alliance that has only ever existed in a private chat",
      "Reveal a live idol or advantage, or who holds one",
      "Repeat anything from the Exile chat into the main game",
    ],
    fallback: "That is the period done. Council is next, and somebody is going to Exile Island.",
  },
  {
    id: "council-open",
    name: "Council opens",
    moment: "On the council night, at the set time",
    audience: "everyone",
    handed: ["Who is at council", "Who holds immunity", "How many torches go out tonight"],
    produces: "The opening, and the call to vote",
    needs: "narration",
    bigScreen: true,
    mustNever: [
      "Suggest who to vote for",
      "Say a vote has been cast before the ballots are read",
    ],
    fallback: "Council is open. Cast your vote on your own phone.",
  },
  {
    id: "vote-reveal",
    name: "Votes read one at a time",
    moment: "Voting closes",
    audience: "everyone",
    handed: ["The ballots, in reveal order", "Any tie-break outcome"],
    produces: "One vote read at a time, with the count as it stands",
    needs: "narration",
    bigScreen: true,
    mustNever: [
      "Read a vote out of order or run the count ahead of the reveal. The one-at-a-time reveal is the drama and spoiling it spends it",
      "Show a ballot to anybody, the organiser included, before this moment",
      "Say who a player voted for if the format keeps it secret",
    ],
    fallback: "First vote.",
  },
  {
    id: "torch-out",
    name: "The torch goes out",
    moment: "The count is settled",
    audience: "everyone",
    handed: ["Who is out", "Where they go: Exile Island, or the jury", "Which period it is"],
    produces: "The elimination, and where they are headed",
    needs: "narration",
    bigScreen: true,
    mustNever: [
      "Treat it as the end of their season. Nobody is truly out, and a player who thinks they are stops opening the app",
      "Use the show's words for this moment. There is a guardrail on it, and it exists because this is the line a model will reach for",
    ],
    fallback: "Your torch is out. Exile Island is not the end of this.",
  },
  {
    id: "merge",
    name: "The merge",
    moment: "The period the plan sets as the merge",
    audience: "everyone",
    handed: ["The new tribe name and colour", "Who is left", "That challenges are individual now"],
    produces: "The merge announcement and what changes",
    needs: "narration",
    bigScreen: true,
    mustNever: ["Keep speaking about two tribes afterwards"],
    fallback: "Two tribes, one. New bandana, and from here it is every player for themselves.",
  },
  {
    id: "twist",
    name: "Island twist",
    moment: "The island's twist fires",
    audience: "everyone",
    handed: ["The twist name and its effect", "Who or what it lands on"],
    produces: "The twist, announced as it hits",
    needs: "narration",
    bigScreen: true,
    mustNever: [
      "Warn anybody it is coming",
      "Invent a twist. The island owns the list and the host reads from it",
    ],
    fallback: "The island has thrown something at you.",
  },
  {
    id: "idol-clue",
    name: "Idol or advantage clue",
    moment: "A drop lands in a chat",
    audience: "one-player",
    handed: ["The clue", "How long the drop lives"],
    produces: "The clue, in the host's voice, inside the chat",
    needs: "narration",
    bigScreen: false,
    mustNever: [
      "Announce a drop in the host channel. A secret advantage everybody hears about is not one",
      "Say who else got a clue, or that anybody did",
    ],
    fallback: "Something is here for you. It will not wait long.",
  },
  {
    id: "exile-message",
    name: "The message from Exile",
    moment: "Once a period, when Exile Island sends its one message in",
    audience: "everyone",
    handed: ["The message"],
    produces: "The message, delivered and left to land",
    needs: "narration",
    bigScreen: false,
    mustNever: [
      "Say who sent it. Anonymous is the whole mechanic",
      "Soften it, answer it, or take a side on it",
    ],
    fallback: "A message from Exile Island.",
  },
  {
    id: "exile-return",
    name: "The return",
    moment: "A return duel is decided",
    audience: "everyone",
    handed: ["Who won the duel", "Which tribe they return to, or the merged tribe"],
    produces: "The return, played as a surprise to the main game",
    needs: "narration",
    bigScreen: true,
    mustNever: ["Reveal the duel result to the main game before this moment"],
    fallback: "Somebody is back from Exile Island.",
  },
  {
    id: "evacuation",
    name: "Evacuation",
    moment: "The organiser evacuates a player",
    audience: "everyone",
    handed: ["Who has left", "Which period it is"],
    produces: "A short, flat announcement that they have left the island",
    needs: "narration",
    bigScreen: false,
    mustNever: [
      "Make it sound like a vote-off. It is a different event, it carries no Exile place and no jury seat, and dressing it up as drama is unfair to somebody who just had a week",
      "Say why they left, guess at it, or invite anybody to",
      "Take a swipe at them. They may be back next season",
    ],
    fallback: "A player has left the island. The season carries on.",
  },
  {
    id: "newcomer",
    name: "Newcomer",
    moment: "The organiser brings a late joiner or a replacement onto the island, before the first council",
    audience: "everyone",
    handed: ["Who has arrived", "Which tribe they are in", "Whose place they take, if anybody's"],
    produces: "A short welcome that tells the island somebody new is here",
    needs: "narration",
    bigScreen: false,
    mustNever: [
      "Say why the newcomer is late, or why the person they replace left",
      "Make them sound like a lesser player for arriving late. They start level",
    ],
    fallback: "Somebody new has arrived on the island.",
  },
  {
    id: "jury-vote",
    name: "The jury vote",
    moment: "The finale, once the finalists have made their case",
    audience: "everyone",
    handed: ["The finalists", "The jury's ballots, in reveal order", "The finale mode"],
    produces: "The jury vote, read one at a time",
    needs: "narration",
    bigScreen: true,
    mustNever: [
      "Run the count ahead of the reveal",
      "Say which way a juror leaned before they vote",
    ],
    fallback: "The jury has voted. First vote.",
    blockedBy:
      "How a tied jury vote resolves when there are three finalists. An odd jury " +
      "cannot tie in a head to head, which is what the PRD settled, but seven votes " +
      "split 3-3-1 ties two of them. See src/modules/voting/README.md",
  },
  {
    id: "winner-reveal",
    name: "The winner",
    moment: "The jury vote is settled",
    audience: "everyone",
    handed: ["The winner", "The prize", "Sponsor, if there is one"],
    produces: "The reveal, and the prize presented",
    needs: "narration",
    bigScreen: true,
    mustNever: ["Name a vendor", "Promise a prize the organiser did not set"],
    fallback: "You are the last voted off the island. The season is yours.",
  },
];

export function getDuty(id: HostDutyId): HostDuty | undefined {
  return HOST_DUTIES.find((d) => d.id === id);
}

/** Duties that have to reach a model. The costable half of a season. */
export function judgementDuties(): HostDuty[] {
  return HOST_DUTIES.filter((d) => d.needs === "judgement");
}

/** Beats the paired big screen plays big. Phones stay the private surface. */
export function bigScreenDuties(): HostDuty[] {
  return HOST_DUTIES.filter((d) => d.bigScreen);
}

/** Duties waiting on an open question. Each one names it. */
export function blockedDuties(): HostDuty[] {
  return HOST_DUTIES.filter((d) => d.blockedBy !== undefined);
}
