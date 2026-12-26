/**
 * Feedback for Claude, on the server: saving a note, who may read them, and marking one
 * done. The browser never touches the collection itself.
 *
 * Server only. Takes the database as an argument so the emulator test can drive it.
 */
import type { Firestore } from "firebase-admin/firestore";
import { getChallenge, type ChallengeInstance } from "@/modules/challenge-engine";
import {
  GUEST_ID,
  GUEST_NOTES_A_DAY,
  MAX_ANSWER_CHARS,
  MAX_GUEST_CHARS,
  MAX_NAME_CHARS,
  checkDraft,
  isStatus,
  readPath,
  sortNotes,
  type FeedbackNote,
} from "@/modules/feedback";
import type { Player, Season } from "@/modules/game-core";
import { isComputer } from "@/modules/test-season";
import { chatPaths } from "./chat-docs";
import { COLLECTIONS, paths } from "./collections";

type Answer = { ok: true } | { ok: false; message: string };

export async function saveFeedbackFor(
  db: Firestore,
  who: { uid: string; name: string },
  raw: unknown,
  nowMs: number,
): Promise<Answer> {
  const checked = checkDraft(raw);
  if (!checked.ok) return checked;
  const { draft } = checked;
  const { page, seasonId, instanceId, challengeId } = readPath(draft.path);

  let authorName = who.name.trim() || "Somebody";
  let challenge = challengeId ? getChallenge(challengeId) : undefined;
  if (seasonId) {
    const [player, instance] = await Promise.all([
      db.doc(paths.player(seasonId, who.uid)).get(),
      instanceId ? db.doc(`${paths.challenges(seasonId)}/${instanceId}`).get() : null,
    ]);
    authorName = (player.data() as Player | undefined)?.displayName ?? authorName;
    const opened = instance?.data() as ChallengeInstance | undefined;
    if (opened) challenge = getChallenge(opened.challengeId);
  }

  const at = new Date(nowMs).toISOString();
  const ref = db.collection(COLLECTIONS.feedback).doc();
  const note: FeedbackNote = {
    ...draft,
    id: ref.id,
    authorId: who.uid,
    authorName,
    page,
    ...(seasonId ? { seasonId } : {}),
    ...(challenge ? { challenge: { id: challenge.id, name: challenge.name } } : {}),
    status: "open",
    createdAt: at,
    updatedAt: at,
  };
  await ref.create(note);
  return { ok: true };
}

/**
 * A note from somebody who isn't signed in. Only about a challenge on the Try it page, which
 * is the one place people are sent without an account. Capped by the day, so a flood stops
 * and costs little.
 */
export async function saveGuestFeedbackFor(db: Firestore, name: unknown, raw: unknown, nowMs: number): Promise<Answer> {
  const checked = checkDraft(raw);
  if (!checked.ok) return checked;
  const { draft } = checked;
  if (draft.text.length > MAX_GUEST_CHARS) return { ok: false, message: "That's a long one. Split it into two." };
  const { challengeId } = readPath(draft.path);
  if (!draft.path.startsWith(TRY) || !challengeId || !getChallenge(challengeId)) {
    return { ok: false, message: "Sign in to leave feedback on this page." };
  }
  const since = new Date(nowMs - 24 * 3_600_000).toISOString();
  const today = await db.collection(COLLECTIONS.feedback).where("createdAt", ">=", since).count().get();
  if (today.data().count >= GUEST_NOTES_A_DAY) return { ok: false, message: "That's all the feedback we can take today. Try again tomorrow." };
  const called = typeof name === "string" ? name.trim().slice(0, MAX_NAME_CHARS) : "";
  return saveFeedbackFor(db, { uid: GUEST_ID, name: `${called || "Somebody"} (not signed in)` }, draft, nowMs);
}

/** Where the challenges to try live. */
const TRY = "/try/";

interface Reads {
  /** The team. */
  all: boolean;
  /** Themselves and whoever they have tested with. */
  people: Set<string>;
  /** Been in a test season, so what anybody wrote about a challenge to try is theirs to read. */
  tester: boolean;
}

const mayRead = (reads: Reads, note: FeedbackNote): boolean =>
  reads.all || reads.people.has(note.authorId) || (reads.tester && note.path.startsWith(TRY));

/** Whose notes this person may read. */
async function whatTheyRead(db: Firestore, uid: string): Promise<Reads> {
  const [staff, mine] = await Promise.all([
    db.doc(chatPaths.staff(uid)).get(),
    db.collection(`${COLLECTIONS.users}/${uid}/memberships`).get(),
  ]);
  const people = new Set([uid]);
  if (staff.exists) return { all: true, people, tester: true };
  let tester = false;
  await Promise.all(
    mine.docs.map(async ({ id }) => {
      const [season, players] = await Promise.all([
        db.doc(paths.season(id)).get(),
        db.collection(paths.players(id)).get(),
      ]);
      // The membership is on their own page of the database, so the season has the last word.
      const s = season.data() as Season | undefined;
      const ids = players.docs.map((d) => d.id);
      if (!s?.testSeason || !(s.organiserId === uid || ids.includes(uid))) return;
      tester = true;
      for (const p of [s.organiserId, ...ids]) if (!isComputer(p)) people.add(p);
    }),
  );
  return { all: false, people, tester };
}

export async function feedbackFor(db: Firestore, uid: string): Promise<FeedbackNote[]> {
  const reads = await whatTheyRead(db, uid);
  const notes = db.collection(COLLECTIONS.feedback);
  if (reads.all) return sortNotes((await notes.get()).docs.map((d) => d.data() as FeedbackNote));
  const found = await Promise.all([
    ...[...reads.people].map((id) => notes.where("authorId", "==", id).get()),
    // Every path that starts with /try/. "0" is the next character after "/".
    ...(reads.tester ? [notes.where("path", ">=", TRY).where("path", "<", "/try0").get()] : []),
  ]);
  const byId = new Map(found.flatMap((s) => s.docs.map((d) => [d.id, d.data() as FeedbackNote])));
  return sortNotes([...byId.values()]);
}

/** Mark a note done, or to talk about, with a line on what happened. Anybody who can read it can. */
export async function answerFeedbackFor(
  db: Firestore,
  uid: string,
  noteId: string,
  status: unknown,
  answer: unknown,
  nowMs: number,
): Promise<Answer> {
  const missing = { ok: false as const, message: "That note is not there." };
  if (!/^[\w-]+$/.test(noteId)) return missing;
  if (!isStatus(status)) return { ok: false, message: "That did not come through. Try again." };
  const ref = db.collection(COLLECTIONS.feedback).doc(noteId);
  const [note, reads] = await Promise.all([ref.get(), whatTheyRead(db, uid)]);
  if (!note.exists || !mayRead(reads, note.data() as FeedbackNote)) return missing;
  await ref.update({
    status,
    answer: typeof answer === "string" ? answer.trim().slice(0, MAX_ANSWER_CHARS) : "",
    updatedAt: new Date(nowMs).toISOString(),
  });
  return { ok: true };
}
