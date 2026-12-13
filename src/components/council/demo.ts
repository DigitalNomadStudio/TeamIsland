/**
 * The demo council: who is at it, and the ballots the other phones would send.
 *
 * Standing in for live reads from the other players, the same way the challenge
 * screens stand in for rivals. Nothing here decides a rule: every ballot goes
 * through `castBallot`, so a demo vote that the module would refuse is refused.
 */
import { castBallot, checkBallot, openCouncil, type Council } from "@/modules/voting";

export const ME = "you";

export interface DemoPlayer {
  id: string;
  name: string;
  /** For a tie the revote cannot settle: lowest goes. */
  reputation: number;
}

export const PLAYERS: DemoPlayer[] = [
  { id: ME, name: "You", reputation: 61 },
  { id: "mia", name: "Mia", reputation: 74 },
  { id: "jonno", name: "Jonno", reputation: 48 },
  { id: "priya", name: "Priya", reputation: 80 },
  { id: "tane", name: "Tane", reputation: 55 },
  { id: "dek", name: "Dek", reputation: 42 },
  { id: "rosa", name: "Rosa", reputation: 66 },
  { id: "yusuf", name: "Yusuf", reputation: 51 },
];

/** Priya won the week's immunity challenge, so she cannot be named. */
export const IMMUNE = ["priya"];

/** The demo council sits on a fixed night, so nothing reads the clock. */
export const COUNCIL_AT = "2027-02-08T09:00:00.000Z";

export function playerName(id: string): string {
  return PLAYERS.find((p) => p.id === id)?.name ?? id;
}

export function openDemoCouncil(): Council {
  return openCouncil({
    id: "demo-council",
    seasonId: "demo",
    period: 3,
    at: COUNCIL_AT,
    voterIds: PLAYERS.map((p) => p.id),
    immuneIds: IMMUNE,
    tribeId: "demo-tribe",
  });
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Every other voter casts a ballot for this round. A council has a story, so
 * the votes are not uniform: two names draw most of the fire, which is what
 * makes a count close, and close counts are what make a revote possible.
 */
export function castOtherBallots(council: Council, seed: number): Council {
  const rand = mulberry32(seed * 7919 + council.revoteRound * 104729);
  const pool =
    council.status === "revote"
      ? (council.revoteCandidateIds ?? [])
      : council.candidateIds.filter((id) => !council.immuneIds.includes(id));

  // The two names the tribe is talking about tonight.
  const shuffled = [...pool].sort(() => rand() - 0.5);
  const [first, second] = shuffled;

  let next = council;
  for (const voterId of council.voterIds) {
    if (voterId === ME) continue;
    const options = pool.filter((id) => checkBallot(next, voterId, id).ok);
    if (options.length === 0) continue; // sitting out a revote they are tied in

    const roll = rand();
    let pick: string;
    if (roll < 0.45 && options.includes(first)) pick = first;
    else if (roll < 0.8 && options.includes(second)) pick = second;
    else pick = options[Math.floor(rand() * options.length)];

    next = castBallot(next, voterId, pick, COUNCIL_AT).council;
  }
  return next;
}
