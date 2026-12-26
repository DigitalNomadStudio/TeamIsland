/**
 * Feedback for Claude: what a note must have, which page it is about, and how the whole
 * list reads as plain text. Pure, so every rule here is a test case.
 */
import type { FeedbackDraft, FeedbackKind, FeedbackNote, FeedbackStatus } from "./types";

export const MAX_FEEDBACK_CHARS = 4000;
export const MAX_ANSWER_CHARS = 2000;

/** Who a note is from when nobody was signed in. Never a real account's id. */
export const GUEST_ID = "guest";
/** Shorter than a tester's, because anybody with the address can write one. */
export const MAX_GUEST_CHARS = 1500;
export const MAX_NAME_CHARS = 40;
/** Notes in a day, everybody's together, before the ones from guests stop. Enough for a crowd, and it holds off a flood. */
export const GUEST_NOTES_A_DAY = 200;

export const KIND_WORDS: Record<FeedbackKind, string> = {
  change: "Change this",
  idea: "An idea",
  broken: "Something's broken",
};

export const STATUS_WORDS: Record<FeedbackStatus, string> = {
  open: "To do",
  discuss: "To talk about",
  done: "Done",
};

export const isKind = (v: unknown): v is FeedbackKind => typeof v === "string" && Object.hasOwn(KIND_WORDS, v);
export const isStatus = (v: unknown): v is FeedbackStatus => typeof v === "string" && Object.hasOwn(STATUS_WORDS, v);

/** The end of a season address, in the words on the screen. */
const SEASON_PAGES: Record<string, string> = {
  "": "Camp",
  bunker: "The bunker",
  cases: "Chat cases",
  challenges: "Challenges",
  chats: "Chats",
  council: "Tribal council",
  "departure-lounge": "Departure lounge",
  exile: "Exile Island",
  finale: "The finale",
  guide: "The guide",
  idol: "The secret puzzle",
  roster: "Roster",
  selfie: "Selfie",
  tribes: "Tribes",
};

const PAGES: Record<string, string> = {
  "": "Front page",
  council: "Council practice",
  feedback: "Feedback list",
  guide: "The guide",
  join: "Joining a season",
  play: "Challenge list",
  progress: "Building the island",
  seasons: "My seasons",
  setup: "Season setup",
  "test-season": "Starting a test season",
  try: "Try it",
};

/** Which season, and which challenge, an address is about. */
export function readPath(path: string): { page: string; seasonId?: string; instanceId?: string; challengeId?: string } {
  const [root = "", id, screen = "", item] = path.split(/[?#]/)[0].split("/").filter(Boolean);
  if (root === "season" && id) {
    const page = screen === "challenges" && item ? "A challenge" : screen === "chats" && item ? "A chat" : (SEASON_PAGES[screen] ?? screen);
    return { page, seasonId: id, ...(screen === "challenges" && item ? { instanceId: item } : {}) };
  }
  const page = PAGES[root] ?? root;
  return (root === "try" || root === "play") && id ? { page, challengeId: id } : { page };
}

/** A clean draft, or why not. Nothing a phone sends is taken as it comes. */
export function checkDraft(raw: unknown): { ok: true; draft: FeedbackDraft } | { ok: false; message: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const text = typeof r.text === "string" ? r.text.trim() : "";
  if (text.length === 0) return { ok: false, message: "Write something first." };
  if (text.length > MAX_FEEDBACK_CHARS) return { ok: false, message: "That's a long one. Split it into two." };
  if (!isKind(r.kind) || typeof r.path !== "string" || !r.path.startsWith("/")) {
    return { ok: false, message: "That did not come through. Try again." };
  }
  const extra = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : undefined);
  const moment = extra(r.moment);
  const screen = extra(r.screen);
  return {
    ok: true,
    draft: { text, kind: r.kind, path: r.path.slice(0, 300), ...(moment ? { moment } : {}), ...(screen ? { screen } : {}) },
  };
}

const ORDER: FeedbackStatus[] = ["open", "discuss", "done"];

/** Still to do first, then the newest. */
export function sortNotes(notes: FeedbackNote[]): FeedbackNote[] {
  return [...notes].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || b.createdAt.localeCompare(a.createdAt),
  );
}

/** Everything about one note, a line each. */
export function noteAsText(n: FeedbackNote): string {
  const place = [n.page, n.challenge ? `${n.challenge.name} (${n.challenge.id})` : null].filter(Boolean).join(", ");
  return [
    `[${STATUS_WORDS[n.status]}] ${KIND_WORDS[n.kind]}, from ${n.authorName}, ${n.createdAt}`,
    `Page: ${place}, ${n.path}`,
    n.moment ? `At the time: ${n.moment}` : null,
    n.screen ? `Screen: ${n.screen}` : null,
    `Note: ${n.text}`,
    n.answer ? `Answer: ${n.answer}` : null,
    `Id: ${n.id}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export const notesAsText = (notes: FeedbackNote[]) => sortNotes(notes).map(noteAsText).join("\n\n");
