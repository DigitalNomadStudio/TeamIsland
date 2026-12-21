/**
 * The challenges for Les to play and mark. Ten on 16 December 2026, and the harder ones
 * after them as they are built.
 *
 * The ten are as different from each other as the catalogue gets, so the marks say
 * which kinds of challenge suit which groups before any more are built. A working tool
 * for us, not part of a season. One that gets put aside stays here as a possible, and
 * is not counted or offered as the next one to play.
 */
import { getChallenge } from "@/modules/challenge-engine";

export interface TenItem {
  id: string;
  /** How a winner is found, in a few words. */
  decidedBy: string;
  /** Its play screen works. Turn these on as they land. */
  ready: boolean;
}

export const TEN: TenItem[] = [
  { id: "A01", decidedBy: "The app scores it. Furthest wins.", ready: true },
  { id: "A63", decidedBy: "The app scores it. Most points wins.", ready: true },
  { id: "A81", decidedBy: "The app scores it. Closest without going over wins.", ready: true },
  { id: "A37", decidedBy: "The group judges the photos. Quickest good one wins.", ready: true },
  { id: "A09", decidedBy: "The app scores it. Most right wins.", ready: true },
  { id: "A71", decidedBy: "The other players pick their favourites.", ready: true },
  { id: "A86", decidedBy: "The app times it. Your longest go counts.", ready: true },
  { id: "A59", decidedBy: "Everybody picks somebody. Nobody wins, but somebody loses.", ready: true },
  { id: "A42", decidedBy: "The app times it. Longest wins.", ready: true },
  { id: "A84", decidedBy: "The app counts your hints. Fewest wins.", ready: true },
  { id: "A103", decidedBy: "The app times it. Quickest wins.", ready: true },
  { id: "A104", decidedBy: "The app adds up each tribe's kilometres. Most wins.", ready: true },
  { id: "A105", decidedBy: "The app times it. Quickest wins.", ready: true },
  { id: "A106", decidedBy: "The app times it. Quickest wins.", ready: true },
  { id: "A107", decidedBy: "The app counts the bags. First tribe to find them all wins.", ready: true },
  { id: "A108", decidedBy: "The bandanas are dealt before anybody digs, so the tribes always come out even.", ready: true },
  { id: "A109", decidedBy: "The app counts who picked what. The rarer your answers, the more points, and a wrong one scores nothing.", ready: true },
  { id: "A110", decidedBy: "The app marks it. Most right wins, and the quickest breaks a tie.", ready: true },
];

export const isAside = (t: TenItem): boolean => getChallenge(t.id)?.setAside === true;

/** The ones we are still going through. */
export const IN_PLAY: TenItem[] = TEN.filter((t) => !isAside(t));

export const SUITS = ["Senior", "Junior", "Both", "Not suitable", "Not needed"] as const;
export type Suits = (typeof SUITS)[number];

export interface Mark {
  suits?: Suits;
  note?: string;
  /** From opening the challenge to marking it. */
  seconds?: number;
}

export type Marks = Record<string, Mark>;

/** The next one to play after this: the first ready one not marked yet, going round once. */
export function nextToPlay(marks: Marks, afterId?: string): TenItem | undefined {
  const from = TEN.findIndex((t) => t.id === afterId) + 1;
  return [...TEN.slice(from), ...TEN.slice(0, from)].find((t) => t.ready && !isAside(t) && t.id !== afterId && !marks[t.id]?.suits);
}

export function spokenTime(seconds: number): string {
  if (seconds < 60) return "under a minute";
  const minutes = Math.round(seconds / 60);
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

/** The marks as a message to paste into the chat. */
export function marksMessage(marks: Marks, nameOf: (id: string) => string): string {
  const lines = TEN.filter((t) => marks[t.id]?.suits || marks[t.id]?.note?.trim()).map((t) => {
    const m = marks[t.id];
    const time = m.seconds === undefined ? "" : `, ${spokenTime(m.seconds)}`;
    const note = m.note?.trim() ? `. ${m.note.trim()}` : "";
    return `${nameOf(t.id)} (${t.id}): ${m.suits ?? "no mark yet"}${time}${note}`;
  });
  return ["My challenge marks", ...lines].join("\n");
}
