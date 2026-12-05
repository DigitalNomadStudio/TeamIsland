/**
 * The host is an AI character with its own avatar, voice and catchphrases. It
 * announces challenges, scores what it can, recaps the drama and runs tribal
 * council, so no organiser is stuck refereeing every night.
 *
 * One host ships for the pilot; the picker comes later.
 */
export interface Host {
  id: string;
  name: string;
  personality: string;
  /** ElevenLabs voice id, filled in when the voices are cut. */
  voiceId?: string;
  catchphrase: string;
  available: boolean;
}

export const HOSTS: Host[] = [
  {
    id: "sea-captain",
    name: "The Captain",
    personality: "Gruff old sea captain. Short sentences, salt in every one.",
    catchphrase: "Torches up. Someone's swimming home.",
    available: true,
  },
  {
    id: "surfer",
    name: "Reef",
    personality: "Cheeky surfer. Thinks the whole thing is hilarious.",
    catchphrase: "Big call, team. Big call.",
    available: false,
  },
  {
    id: "showman",
    name: "Maxwell Grand",
    personality: "Dramatic game-show type. Pauses far too long before a reveal.",
    catchphrase: "And... the island has decided.",
    available: false,
  },
];

export const DEFAULT_HOST = HOSTS[0];

export function getHost(id: string): Host {
  return HOSTS.find((h) => h.id === id) ?? DEFAULT_HOST;
}

/**
 * The Guide is not a host. It welcomes players, explains the game in a minute or
 * two, then hands over to the host the organiser picked.
 */
export const GUIDE = {
  id: "guide",
  name: "Finn",
  personality:
    "Quirky, self-aware NPC. Loops its own lines, glitches, knows it is stuck on the island.",
  catchphrase: "Welcome to the island! Welcome to the island! ...sorry, that happens.",
};
