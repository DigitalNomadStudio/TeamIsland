/**
 * Finn's onboarding: the story and the rules in a minute or two, then the
 * hand-over to the host.
 *
 * PRD, The Guide: welcome, the story, tribes, challenges, idols, Exile Island
 * and voting, then hand over. Finn is an NPC who knows it: loops its lines,
 * glitches on the catchphrase, and knows it is stuck here. The joke is
 * always Finn, never the player, so it reads the same in an office.
 *
 * Pure: the same season gives the same words every time. A screen picks a beat
 * by index; a recording script is these lines in order.
 */
import { resolveFormat, type SeasonSetup } from "@/modules/game-core";
import type { GuideBeat, GuideHost, GuideSeason } from "./types";

/** The line Finn glitches on: the opening of `GUIDE.catchphrase` in the host module. */
export const FINN_LOOP = "Welcome to the island! Welcome to the island!";

/** Plain speaking pace for a recorded voice. The timing test leans on it. */
export const WORDS_PER_MINUTE = 150;

/** Direction for whoever cuts Finn's voice. Not shown to players. */
export const FINN_VOICE =
  "Bright, a touch too eager, slightly rushed. Snaps back into the catchphrase like a looped recording, then stops short. Warm, never manic.";

const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six"];

function say(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

/** The season Finn assumes when told nothing: the PRD's standard one. */
const STANDARD: Required<GuideSeason> = {
  unit: "week",
  quickFires: true,
  junior: false,
  exileReturns: 1,
  finalistCount: 3,
};

/** What Finn needs to know about a season, read from its setup. */
export function guideSeasonFrom(setup: SeasonSetup): GuideSeason {
  const format = resolveFormat(setup);
  return {
    unit: format.unit,
    quickFires: format.quickFires,
    junior: setup.junior ?? false,
    exileReturns: setup.exileReturns,
    finalistCount: setup.finalistCount,
  };
}

/**
 * Everything Finn says before the hand-over, in order. The hand-over is its
 * own function because it needs to know who is taking over.
 */
export function onboardingBeats(season: GuideSeason = {}): GuideBeat[] {
  const s = { ...STANDARD, ...season };
  const every = s.unit === "night" ? "every night" : "every week";
  const period = s.unit === "night" ? "night" : "week";

  const welcome: GuideBeat = {
    id: "welcome",
    title: "Welcome to the island",
    lines: [
      FINN_LOOP,
      "...Sorry. That happens.",
      "I'm Finn, the guide. I've been the guide for ages.",
      "You've been pulled into the island. The only way back to real life is to be the last one standing.",
    ],
    takeaway: "You're on the island. Last one standing wins and goes home.",
    glitch: FINN_LOOP,
  };

  const tribes: GuideBeat = {
    id: "tribes",
    title: "Two tribes",
    lines: [
      "Everybody gets split into two tribes, each with a name and a colour. You wear yours as a bandana.",
      "Around halfway the tribes merge into one, and from then on it's every player for themselves.",
    ],
    takeaway: "Two tribes until halfway, then one, and you're on your own.",
  };

  const challenges: GuideBeat = {
    id: "challenges",
    title: "Challenges and immunity",
    lines: [
      `A challenge drops to your phone ${every}, with a deadline.`,
      "Do it wherever you are, and send photo or video proof, stamped with the time and place. No gallery uploads. I tried.",
      `Top score wins immunity: nobody can vote you out that ${period}.`,
      ...(s.quickFires && s.unit === "week"
        ? ["A weekend quick-fire pays too, without immunity."]
        : []),
    ],
    takeaway: `A challenge ${every}. Win it and you're safe that ${period}.`,
  };

  const chats: GuideBeat = s.junior
    ? {
        id: "chats",
        title: "The chats and the idols",
        lines: [
          "Between challenges, the game happens in your tribe chat, and your organiser can see it.",
          "Hidden idols and clues drop in there, and some vanish in ten minutes. Blink and you... where was I?",
        ],
        takeaway: "Plan in your tribe chat. Idols and clues drop there and vanish fast.",
      }
    : {
        id: "chats",
        title: "The chats and the idols",
        lines: [
          "Between challenges, the real game happens in the chats: your tribe, private chats, secret alliances.",
          "Hidden idols and clues only drop in there, and some vanish in ten minutes. Blink and you... where was I?",
        ],
        takeaway: "Scheme in the chats. Idols and clues drop there and vanish fast.",
      };

  const council: GuideBeat = {
    id: "council",
    title: "Council night",
    lines: [
      "Then it's council night. Everyone votes in secret, on their own phone.",
      "The votes come out one at a time, and a torch goes out. Not even I see how you voted.",
    ],
    takeaway: "Secret votes, revealed one by one. A torch goes out.",
  };

  const comeBack =
    s.exileReturns > 0
      ? `Win there and you can fight your way back in. ${capitalise(say(s.exileReturns))} of you ${
          s.exileReturns === 1 ? "does" : "do"
        }, every season.`
      : "Nobody comes back in this season, but you're not finished: there's still the jury.";

  const exile: GuideBeat = {
    id: "exile",
    title: "Exile Island",
    lines: [
      "Torch out isn't game over. You go to Exile Island, a game of its own, run upside down.",
      comeBack,
    ],
    takeaway:
      s.exileReturns > 0
        ? "Voted off? You go to Exile Island, and there's a way back."
        : "Voted off? You go to Exile Island and help pick the winner.",
  };

  const finale: GuideBeat = {
    id: "finale",
    title: "The finale",
    lines: [
      `At the end, the last ${say(s.finalistCount)} standing face a jury of everyone who went out.`,
      "The jury picks the winner, and the winner goes home. To real life. I've heard it's nice.",
    ],
    takeaway: `The last ${say(s.finalistCount)} face a jury. The jury picks the winner.`,
  };

  return [welcome, tribes, challenges, chats, council, exile, finale];
}

/**
 * Finn hands over and goes back to the loop. With one host it names them; with
 * none chosen yet it says the organiser picks.
 */
export function handOverBeat(host: GuideHost | null): GuideBeat {
  const who = host
    ? `Now I'm handing you to your host, ${host.name}, who runs the game from here.`
    : "Now I'm handing you to your host. Your organiser picks which of these two runs the game.";
  return {
    id: "hand-over",
    title: host ? `Over to ${host.name}` : "Over to your host",
    lines: [
      "That's the whole thing.",
      who,
      "Me? I stay here.",
      FINN_LOOP,
      "...Sorry. Off you go.",
    ],
    takeaway: host
      ? `${host.name} runs your season. Finn's always here if you need the rules again.`
      : "Your host runs the season. Finn's always here if you need the rules again.",
    glitch: FINN_LOOP,
  };
}

/** The whole walk-through: every beat, hand-over last. */
export function onboardingScript(season: GuideSeason = {}, host: GuideHost | null = null): GuideBeat[] {
  return [...onboardingBeats(season), handOverBeat(host)];
}

/** Roughly how long a beat takes to say aloud, in seconds. */
export function spokenSeconds(beat: GuideBeat): number {
  const words = beat.lines.join(" ").split(/\s+/).filter(Boolean).length;
  return (words / WORDS_PER_MINUTE) * 60;
}

/** Roughly how long the whole script takes to say aloud, in seconds. */
export function scriptSeconds(beats: GuideBeat[]): number {
  return beats.reduce((sum, b) => sum + spokenSeconds(b), 0);
}

/** The script as one block of text, in order, for whoever records it. */
export function recordingScript(beats: GuideBeat[]): string {
  return beats.map((b) => `${b.title.toUpperCase()}\n${b.lines.join("\n")}`).join("\n\n");
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
