/**
 * Seeds the local emulators with a season that has the four group challenges open
 * at once: Read the Room, Split the Difference, Best Caption and Who Said What.
 * Everybody but Ana has already put their answers in, so signing in as Ana and
 * playing each one shows the whole of it. "Run it now" on the roster (signed in
 * as the organiser) moves it on to part two; then the `part-two` step puts in
 * everybody else's votes and guesses; then "Run it now" again gives the results.
 *
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   JITI_ALIAS='{"@":"D:/TeamIsland/src"}' npx jiti scripts/seed-together-emulator.ts
 *   JITI_ALIAS='{"@":"D:/TeamIsland/src"}' npx jiti scripts/seed-together-emulator.ts part-two
 *
 * Emulator only: it refuses to run without FIRESTORE_EMULATOR_HOST pointing at the
 * local machine. The accounts are test accounts on the emulator and nowhere else;
 * they sign in with the password below.
 */
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { createSeason, defaultSetup, todayISO } from "@/modules/game-core";
import {
  QUESTION_BANK,
  captionsFor,
  getChallenge,
  openInstance,
  quizFor,
  roomList,
  type ChallengeInstance,
} from "@/modules/challenge-engine";
import { enterFor, instanceDoc, instanceEntries } from "@/lib/firebase/challenges-server";

process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "127.0.0.1:9099";
if (!process.env.FIRESTORE_EMULATOR_HOST.startsWith("127.0.0.1")) {
  throw new Error("This only seeds the local emulators.");
}

const SEASON = "together-season";
const PASSWORD = "island-test-only";
const PEOPLE = ["ana", "ben", "cal", "dee", "eli", "fay", "gus", "hal"];
const OTHERS = PEOPLE.slice(1);
const name = (uid: string) => uid[0].toUpperCase() + uid.slice(1);
const CAPTIONS = ["Day one. Already lost.", "Who packed the snacks?", "Not my raft.", "Send help. Or chips.", "Living the dream.", "This was not the brochure.", "Out of office."];

initializeApp({ projectId: "demo-teamisland" });
const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });
const auth = getAuth();

async function wipe(path: string) {
  const docs = await db.collection(path).get();
  for (const d of docs.docs) {
    for (const sub of await d.ref.listCollections()) await wipe(sub.path);
    await d.ref.delete();
  }
}

async function seed() {
  for (const uid of ["org", ...PEOPLE]) {
    const account = { email: `${uid}@example.test`, password: PASSWORD, displayName: name(uid) };
    const exists = await auth.getUser(uid).then(() => true, () => false);
    if (exists) await auth.updateUser(uid, account);
    else await auth.createUser({ uid, ...account });
  }
  const seasonRef = db.doc(`seasons/${SEASON}`);
  for (const sub of await seasonRef.listCollections()) await wipe(sub.path);

  // The season starts in a year, so its own draw opens nothing while this is tried.
  const later = `${Number(todayISO().slice(0, 4)) + 1}${todayISO().slice(4)}`;
  const season = createSeason(
    defaultSetup({ name: "Together island", startDate: later, playerCount: PEOPLE.length, formatId: "mini" }),
    "org",
    { id: SEASON },
  );
  await seasonRef.set({ ...season, status: "running", merged: true });
  for (const uid of PEOPLE) {
    await db.doc(`seasons/${SEASON}/players/${uid}`).set({
      id: uid, seasonId: SEASON, displayName: name(uid), role: "player", status: "in",
      reputation: 50, flagsLeft: 2, photoConsent: true, paid: true, isTestAccount: true,
    });
  }

  const now = Date.now();
  const opened: ChallengeInstance[] = [];
  for (const id of ["A87", "A82", "A71", "A09"]) {
    const challenge = getChallenge(id)!;
    const instance = {
      ...openInstance({
        id: `together-${id}`,
        seasonId: SEASON,
        challenge,
        periodIndex: 1,
        kind: "immunity",
        awardsImmunity: false,
        opensAt: new Date(now - 60_000).toISOString(),
        deadlineAt: new Date(now + 2 * 3_600_000).toISOString(),
        scope: "whole-game",
        eligiblePlayerIds: PEOPLE,
        seed: `${SEASON}/${id}`,
      }),
      // No twist, so what is tried is the plain game.
      twistId: undefined,
      twist: undefined,
    };
    await instanceDoc(db, SEASON, instance.id).set(instance);
    opened.push(instance);
  }
  const [room, crowd, caption, said] = opened;
  for (const [i, uid] of OTHERS.entries()) {
    const send = (instanceId: string, answer: unknown) => enterFor(db, uid, SEASON, instanceId, { score: 0, answer }, now);
    await send(room.id, { kind: "order", order: roomList(room.seed!, PEOPLE, uid, false) });
    await send(crowd.id, { kind: "number", value: 15 + i * 7 });
    await send(caption.id, { kind: "caption", text: CAPTIONS[i] });
    await send(said.id, {
      kind: "said",
      said: QUESTION_BANK.slice(i * 11, i * 11 + 3).map((q, n) => ({ questionId: q.id, said: `${name(uid)}'s answer ${n + 1}` })),
    });
  }
  console.log(`Seeded ${SEASON}. Sign in as ana@example.test and open /season/${SEASON}/challenges.`);
  console.log(`Part two opens ${caption.partTwoAt}. Run it now on the roster, as org@example.test, to get there sooner.`);
}

/** Everybody but Ana votes and guesses. Run once part two has opened. */
async function partTwo() {
  const now = Date.now();
  const at = (id: string) => `together-${id}`;
  for (const uid of OTHERS) {
    const send = (instanceId: string, answer: unknown) => enterFor(db, uid, SEASON, instanceId, { score: 0, answer }, now);
    const seedOf = (id: string) => `${SEASON}/${id}`;
    const captions = captionsFor(await instanceEntries(db, SEASON, at("A71")), seedOf("A71"), uid);
    const voted = await send(at("A71"), { kind: "caption", picks: captions.slice(0, 3).map((c) => c.id) });
    const quiz = quizFor(await instanceEntries(db, SEASON, at("A09")), seedOf("A09"), uid);
    const guessed = await send(at("A09"), { kind: "said", guesses: quiz.map((q) => q.optionIds[0]), ms: 40_000 });
    if (!voted.ok || !guessed.ok) throw new Error(`${uid}: ${voted.message ?? guessed.message}`);
  }
  console.log("Everybody but Ana has voted and guessed. Run it now again for the results.");
}

await (process.argv.includes("part-two") ? partTwo() : seed());
