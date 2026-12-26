/**
 * Feedback for Claude, on the server: saving a note, who may read them, and marking one
 * done. The browser never touches the collection itself.
 *
 * Server only. Takes the database as an argument so the emulator test can drive it.
 */
import type { Firestore } from "firebase-admin/firestore";
import { getChallenge, type ChallengeInstance } from "@/modules/challenge-engine";
import {
  MAX_ANSWER_CHARS,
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

/** Whose notes this person may read: "all" for the team, or themselves and whoever they have tested with. */
async function readsNotesOf(db: Firestore, uid: string): Promise<Set<string> | "all"> {
  const [staff, mine] = await Promise.all([
    db.doc(chatPaths.staff(uid)).get(),
    db.collection(`${COLLECTIONS.users}/${uid}/memberships`).get(),
  ]);
  if (staff.exists) return "all";
  const people = new Set([uid]);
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
      for (const p of [s.organiserId, ...ids]) if (!isComputer(p)) people.add(p);
    }),
  );
  return people;
}

export async function feedbackFor(db: Firestore, uid: string): Promise<FeedbackNote[]> {
  const people = await readsNotesOf(db, uid);
  const notes = db.collection(COLLECTIONS.feedback);
  if (people === "all") return sortNotes((await notes.get()).docs.map((d) => d.data() as FeedbackNote));
  const found = await Promise.all([...people].map((id) => notes.where("authorId", "==", id).get()));
  return sortNotes(found.flatMap((s) => s.docs.map((d) => d.data() as FeedbackNote)));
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
  const [note, people] = await Promise.all([ref.get(), readsNotesOf(db, uid)]);
  if (!note.exists || (people !== "all" && !people.has((note.data() as FeedbackNote).authorId))) return missing;
  await ref.update({
    status,
    answer: typeof answer === "string" ? answer.trim().slice(0, MAX_ANSWER_CHARS) : "",
    updatedAt: new Date(nowMs).toISOString(),
  });
  return { ok: true };
}
