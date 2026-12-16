/**
 * The host is a character with its own picture, voice and lines. It announces
 * challenges, settles what it can, recaps the drama and runs council, so no
 * organiser is stuck refereeing every night.
 *
 * Two hosts ship, not six. Decision (8 December 2026): the picture never moves,
 * so the writing and the voice are the whole character. Six thin hosts read as
 * broken; two written properly get quoted. `duties.ts` does not care who is
 * speaking, so a third is writing, never a rebuild.
 *
 * Both are our own. They sit in a register other characters made famous — one
 * dry and needling, one a guide who will not be drawn — but a register is free
 * and a character is not, so nothing here is borrowed.
 */
import type { HostDutyId } from "./duties";

/** What the host says for a duty. More than one, so a season does not loop. */
export type HostLines = Partial<Record<HostDutyId, string[]>>;

export interface Host {
  id: string;
  name: string;
  personality: string;
  /** Direction for whoever cuts the voice. Not shown to players. */
  voice: string;
  /** The voice service's id for this host's voice. `scripts/voice-host-intros.mjs` records with it. */
  voiceId?: string;
  catchphrase: string;
  /**
   * What the host says when an organiser taps listen at setup: who it is, how
   * it runs the game, and what it will do. One take, played the same every time.
   */
  intro: string;
  /** The recorded intro, served from `public/`. */
  introAudio: string;
  available: boolean;
  lines: HostLines;
  /**
   * The same moments once the last duel has been fought and Exile Island takes
   * nobody new. A torch that goes out then goes to the jury, and a host who still
   * promised a way back would be lying.
   */
  juryLines: Partial<Record<HostDutyId, string[]>>;
}

/**
 * Vela is the island itself, aware it is running a game and faintly amused by
 * it. She needles everybody and nobody: the joke is always the situation, never
 * the player who just lost. That is what keeps her usable in a workplace.
 */
const VELA: Host = {
  id: "vela",
  name: "Vela",
  personality:
    "Dry, unhurried, faintly amused. Says the quiet part flatly. Never picks on one player: the joke is the situation.",
  voice: "Female. Measured, low, unhurried. Lands the dry lines without winking at them.",
  voiceId: "pFZP5JQG7iQjIQuC4Bku",
  catchphrase: "The island is keeping score.",
  intro:
    "I am Vela. I am the island, more or less. I know this is a game, and I find that faintly amusing. " +
    "I will drop the challenges, tally the scores, and open council when somebody's torch is due to go out. " +
    "I will be dry about it. I needle everybody equally, so nobody needs to take it personally. " +
    "The joke is always the situation, never you. Pick me if your lot can take a little ribbing. " +
    "The island is keeping score.",
  introAudio: "/audio/hosts/vela-intro.mp3",
  available: true,
  lines: {
    welcome: [
      "Welcome to the island. You are one of many. Statistically, this does not end well for you.",
      "You have arrived. The island was expecting somebody. You will do.",
    ],
    "tribes-revealed": [
      "The tribes are set. I had no hand in it, and I am required to tell you so.",
      "Two sides. Check your bandana. That is who you are now.",
    ],
    "challenge-drop": [
      "A challenge is open. You have until the deadline, which I will not be moving.",
      "Something new to do. Read it properly. People never read it properly.",
      "A challenge has landed. The island is keeping score.",
    ],
    "deadline-warning": [
      "An hour left. Your proof is not in. I mention it only because I must.",
      "One hour. Still nothing from you. No pressure, obviously.",
      "The deadline is an hour away and you are not on the list.",
    ],
    "immunity-result": [
      "Scores are in, immunity is settled. Some of you will want to read it twice.",
      "That is immunity decided. It went how it went.",
      "Every entry is scored. The results are on your season screen, where they will stay.",
    ],
    "bunker-first-call": [
      "This one has gone to the bunker. Somebody disagreed, and somebody else agreed with them.",
    ],
    "bunker-verdict": [
      "The bunker has ruled. The entry, the rule and the verdict are all there to read.",
    ],
    recap: [
      "That is the period done. Council is next, and one of you is going to Exile Island.",
      "A period gone. Council next. You all know what that means and you are all pretending not to.",
      "That is the week. Somebody is about to have a worse one.",
    ],
    "council-open": [
      "Council is open. Vote on your own phone, where nobody can watch your face.",
      "Council. Cast your vote. Take your time, it will not help.",
      "Voting is open. Whatever you promised anyone, this is where it stops mattering.",
    ],
    "vote-reveal": ["First vote.", "Next.", "And another."],
    "torch-out": [
      "Your torch is out. Exile Island is not the end of this, which I suspect is small comfort.",
      "That is your torch. The island thanks you for the trouble.",
      "Out you go. There is more game left than you think.",
    ],
    merge: [
      "Two tribes, one. New bandana. From here, each of you is on your own.",
    ],
    twist: [
      "The island has done something. I would call it unfair, but nobody asked me.",
      "That was the island, not me. I only watch.",
    ],
    "idol-clue": ["Something has turned up for you. It will not wait."],
    "exile-message": [
      "A message from Exile Island. One a period. They chose these words carefully.",
      "Exile has sent its one message. Make of it what you like.",
    ],
    "exile-return": ["Somebody is back from Exile Island. Do try to look pleased."],
    evacuation: ["A player has left the island. The season carries on, as it always does."],
    newcomer: [
      "Somebody new has arrived on the island. Late, but the island has seen worse.",
      "A new arrival. Find out what they are good at before they find out about you.",
    ],
    "jury-vote": ["The jury has voted. First vote."],
    "winner-reveal": [
      "You are the last voted off the island. The season is yours. I will not pretend to be surprised.",
    ],
  },
  juryLines: {
    recap: [
      "That is the period done. Council is next, and somebody is about to join the jury.",
      "That is the week. Somebody is about to have a worse one.",
    ],
    "torch-out": [
      "Your torch is out. You are on the jury now. The last ones standing will be very polite to you.",
      "That is your torch. From here you do not play. You decide.",
    ],
  },
};

/**
 * Hollis has run this many times and will tell you exactly what the rules are
 * and nothing else. He is not cold, he is simply not going to be drawn. The
 * steadier choice for an organiser running their first season.
 */
const HOLLIS: Host = {
  id: "hollis",
  name: "Hollis",
  personality:
    "Deadpan, patient, precise. States the rule and stops. Refuses to be drawn into the drama, which is its own kind of funny.",
  voice: "Male. Even, unhurried, warm underneath. Never raises it, never rushes a reveal.",
  voiceId: "onwK4e9ZLuTAKqWW03F9",
  catchphrase: "I only tell you the rules. The rest is your business.",
  intro:
    "I am Hollis. I have run this game more times than I can count, and I run it the same way every time. " +
    "I will drop the challenges, keep the scores, and run council night when it is time to vote. " +
    "I will not take sides and I will not stir the pot. You will do plenty of that yourselves. " +
    "If this is your first season, I am the steady pair of hands. " +
    "I only tell you the rules. The rest is your business.",
  introAudio: "/audio/hosts/hollis-intro.mp3",
  available: true,
  lines: {
    welcome: [
      "Welcome to the island. I am Hollis. I will tell you what the rules are, and nothing else.",
      "You are in. I run the nights and I keep the count. The rest is your business.",
    ],
    "tribes-revealed": [
      "The tribes are set. Check your bandana. That is your side now.",
      "Two tribes. You did not choose them and neither did I.",
    ],
    "challenge-drop": [
      "A challenge is open. Read it, do it, get your proof in before the deadline.",
      "New challenge. The rules are in it. Read them before you start, not after.",
      "This one is open now. The deadline is the deadline.",
    ],
    "deadline-warning": [
      "One hour left on this challenge. Your proof is not in. That is all I am saying.",
      "An hour to go. I have nothing from you yet.",
      "Sixty minutes. You are not on the list.",
    ],
    "immunity-result": [
      "Every entry is scored. Immunity is settled. The results are on your season screen.",
      "That is immunity decided. The scores are there if you want them.",
      "Scoring is done. You can see how it landed.",
    ],
    "bunker-first-call": [
      "This entry is with the bunker. The stamp is being checked. That takes as long as it takes.",
    ],
    "bunker-verdict": [
      "The bunker has ruled. Both sides can see the entry, the rule and the verdict.",
    ],
    recap: [
      "That is the period done. Council is next, and somebody is going to Exile Island.",
      "The period is over. One council night, one torch.",
      "That is the week run. You know what comes next.",
    ],
    "council-open": [
      "Council is open. Cast your vote on your own phone. Nobody sees it but me.",
      "Voting is open. One vote each, and it is final once it is in.",
      "Council. Vote when you are ready.",
    ],
    "vote-reveal": ["First vote.", "Next vote.", "And the next."],
    "torch-out": [
      "Your torch is out. Exile Island is not the end of this.",
      "That is your torch. You are not done, you are somewhere else.",
      "Out. Exile Island is expecting you, and there is a way back.",
    ],
    merge: ["Two tribes are now one. New bandana. From here it is every player for themselves."],
    twist: [
      "The island has thrown something at you. I did not choose it and I cannot undo it.",
      "That is the island. I only tell you what it did.",
    ],
    "idol-clue": ["Something is here for you. It will not wait long."],
    "exile-message": [
      "A message from Exile Island. They get one a period. This is it.",
      "Exile has used its message for the period.",
    ],
    "exile-return": ["Somebody is back from Exile Island. They earned it."],
    evacuation: ["A player has left the island. The season carries on."],
    newcomer: [
      "Somebody new has arrived on the island. Make them welcome.",
      "A new player has joined the island. They start level with everybody else.",
    ],
    "jury-vote": ["The jury has voted. First vote."],
    "winner-reveal": ["You are the last voted off the island. The season is yours."],
  },
  juryLines: {
    recap: [
      "That is the period done. Council is next, and somebody is joining the jury.",
      "The period is over. One council night, one torch.",
    ],
    "torch-out": [
      "Your torch is out. You are on the jury now, and the jury picks the winner.",
      "That is your torch. You have stopped playing and started judging.",
    ],
  },
};

export const HOSTS: Host[] = [HOLLIS, VELA];

/** Hollis, because a first-time organiser wants the one who explains things. */
export const DEFAULT_HOST = HOSTS[0];

export function getHost(id: string): Host {
  return HOSTS.find((h) => h.id === id) ?? DEFAULT_HOST;
}

/** Every line a host has, for the duties it covers. */
export function hostLines(host: Host, duty: HostDutyId, exileClosed = false): string[] {
  return (exileClosed ? host.juryLines[duty] : undefined) ?? host.lines[duty] ?? [];
}

/**
 * The Guide is not a host. It welcomes players, explains the game in a minute or
 * two, then hands over to the host the organiser picked.
 */
export const GUIDE = {
  id: "guide",
  name: "Finn",
  personality:
    "Quirky, self-aware character. Loops its own lines, glitches, knows it is stuck on the island.",
  catchphrase: "Welcome to the island! Welcome to the island! ...sorry, that happens.",
};
