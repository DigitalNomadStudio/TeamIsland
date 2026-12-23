/**
 * The look around: ten stops on the island, in the order a season runs, for
 * somebody who has been sent the site or has stumbled on it.
 *
 * Decision (17 December 2026): everybody gets the same general look, whether an
 * organiser sent them or not. Nobody is shown somebody else's half-made season,
 * and nobody has to sign in to find out what this is.
 *
 * Plain words, not Finn's. Finn tells it as a story; this is for somebody
 * scrolling past, so every stop has to make sense on its own.
 */

export type TourStopId =
  | "setup"
  | "invites"
  | "host"
  | "tribes"
  | "challenges"
  | "chats"
  | "bunker"
  | "council"
  | "exile"
  | "finale";

export interface TourStop {
  id: TourStopId;
  name: string;
  /** Where it falls in a season, in a few words. */
  when: string;
  /** The stop in one sentence, for somebody who reads nothing else. */
  headline: string;
  /** Two to four short sentences or pairs of them. Never a wall. */
  body: string[];
}

export const TOUR_STOPS: TourStop[] = [
  {
    id: "setup",
    name: "Setting up",
    when: "Before it starts",
    headline: "One person sets the season up, and it takes a few minutes.",
    body: [
      "They pick how long it runs: six weeks, eight weeks, three weeks, or eight nights straight, or any length you like. Then how many are playing, who hosts, what kind of challenges you get, and what the winner takes home.",
      "After that the season runs itself, so whoever set it up can play too.",
    ],
  },
  {
    id: "invites",
    name: "The invites",
    when: "Before it starts",
    headline: "A link lands on your phone. First in, best dressed.",
    body: [
      "Some people get a spot held in their name. Everybody else goes for what's left on the group link, and you can watch the number drop.",
      "It's $100 for the season, split between everyone playing, or the organiser pays it in one go. If you miss out you can go on standby, and you're offered the next spot that comes up.",
    ],
  },
  {
    id: "host",
    name: "The host",
    when: "All season",
    headline: "Your host runs the whole show.",
    body: [
      "The host drops the challenges, tells you who's safe, and runs tribal council. There are two to choose from, and they go about it very differently. Have a listen.",
    ],
  },
  {
    id: "tribes",
    name: "The tribe split",
    when: "Day one",
    headline: "Everybody is split into two tribes.",
    body: [
      "The best way is a quick first challenge to find two captains, who then pick their teams one by one while everybody watches. It can also be a straight draw, an even split, or up to the organiser.",
      "Around halfway the two tribes become one. From then on, you're on your own.",
    ],
  },
  {
    id: "challenges",
    name: "The challenges",
    when: "Every week",
    headline: "A challenge lands on every phone, with a deadline.",
    body: [
      "Some you play on your phone, and some send you out to photograph something. You don't have to be fit, or clever, or in the same town.",
      "At first it's tribe against tribe, and the losers go to council. One quick game keeps one of them safe.",
      "Later you play for yourself. Win and you have immunity: nobody can vote you out.",
    ],
  },
  {
    id: "chats",
    name: "The chats",
    when: "Every day",
    headline: "This is where the game is really played.",
    body: [
      "There's a chat for your tribe, private chats, and secret alliances nobody else knows about. Make a deal. Keep it, or don't.",
      "Hidden idols and clues drop into the chats without warning, and some are gone in ten minutes.",
    ],
  },
  {
    id: "bunker",
    name: "The bunker",
    when: "When there's a dispute",
    headline: "Reckon somebody's photo is dodgy? Send it to the bunker.",
    body: [
      "You can't do it alone: somebody has to back you. Then the players who've already been voted out look at it and decide.",
      "So be careful who you vote off. You might need them.",
    ],
  },
  {
    id: "council",
    name: "Tribal council",
    when: "Council night",
    headline: "Everybody votes in secret. Somebody's torch goes out.",
    body: [
      "You vote on your own phone and nobody sees your pick. Then the votes are read out one at a time, until there's a name.",
      "Some weeks, more than one person goes.",
    ],
  },
  {
    id: "exile",
    name: "Exile Island",
    when: "From the first vote",
    headline: "Voted out isn't out.",
    body: [
      "You land on Exile Island, with its own tribes, its own ladder and its own title to win. You keep doing the challenges, and you can stir up trouble for the people who voted you off.",
      "Someone out there can fight their way back into the main game.",
    ],
  },
  {
    id: "finale",
    name: "The finale",
    when: "The last night",
    headline: "The last two or three face the people they voted out.",
    body: [
      "The jury is made up of players who were voted out, and the jury picks the winner. It pays to have been decent about it.",
      "Do it with everybody in one room, or with everybody on their own phone in different cities.",
    ],
  },
];

/**
 * What somebody thinking of running a season sends their group first, before
 * there is anything to join. It promises an invite, not a date or a prize,
 * because neither has been settled when this goes out.
 */
export function headsUpMessage(link: string): string {
  return `I'm thinking of running a season of TeamIsland with us. Have a look around and see how it works: ${link}\n\nKeep an eye out for the invite. It'll be first in, best dressed.`;
}
