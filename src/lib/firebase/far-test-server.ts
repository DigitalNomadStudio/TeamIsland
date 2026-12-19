/**
 * Faraway Friends tried out for real, with no season behind it: one signed-in person, one
 * link, and a friend's photo coming back with the town and the kilometres.
 *
 * One document a person, `farTests/{uid}`, holding all of it, so deleting that deletes
 * everything. It lasts as long as the challenge would and then goes: by the clock, and by
 * the next look at it in case the clock is off. Nobody else is ever shown any of it, and
 * the one-friend-each check is left out, so the same two phones can be used again.
 *
 * Server only.
 */
import type { Firestore } from "firebase-admin/firestore";
import { FAR_HOURS, FAR_REFUSALS, bankKm, beatsBanked, checkArrival, firstName, kmBetween, readPlace, type Place } from "@/modules/challenge-engine";
import { townNear } from "@/modules/places";
import { cleanPhoto, isToken, newToken, type LinkView, type MyFar, type PhotoInput } from "./far-server";

interface TestDoc {
  uid: string;
  token: string;
  senderName: string;
  from: Place;
  madeAt: string;
  expiresAt: string;
  arrivals: number;
  km?: number;
  town?: string;
  image?: string;
  /** The friend's way back to their photo. */
  receipt?: string;
}

type Answer<T = object> = ({ ok: true } & T) | { ok: false; message: string };
const no = (message: string): { ok: false; message: string } => ({ ok: false, message });
const iso = (ms: number) => new Date(ms).toISOString();
const testDoc = (db: Firestore, uid: string) => db.doc(`farTests/${uid}`);

const past = (test: TestDoc, nowMs: number) => nowMs > Date.parse(test.expiresAt);

/** Make a link, or hand back the one they've got. Measured from where they were the first time. */
export async function makeTestLink(
  db: Firestore,
  uid: string,
  displayName: string | undefined,
  rawPlace: unknown,
  nowMs: number,
): Promise<Answer<{ token: string }>> {
  return db.runTransaction(async (tx): Promise<Answer<{ token: string }>> => {
    const ref = testDoc(db, uid);
    const was = (await tx.get(ref)).data() as TestDoc | undefined;
    if (was && !past(was, nowMs)) return { ok: true, token: was.token };
    const from = readPlace(rawPlace);
    if (!from) return no("Your phone didn't say where you are. Turn location on and try again.");
    const test: TestDoc = {
      uid,
      token: newToken(),
      senderName: firstName(displayName ?? ""),
      from,
      madeAt: iso(nowMs),
      expiresAt: iso(nowMs + FAR_HOURS * 3_600_000),
      arrivals: 0,
    };
    tx.set(ref, test);
    return { ok: true, token: test.token };
  });
}

/** How it's going. Anything past its day is deleted on the way through. */
export async function myTest(db: Firestore, uid: string, nowMs: number): Promise<MyFar> {
  const ref = testDoc(db, uid);
  const test = (await ref.get()).data() as TestDoc | undefined;
  if (!test) return { photo: "none" };
  if (past(test, nowMs)) {
    await ref.delete();
    return { photo: "none" };
  }
  return { token: test.token, km: test.km, town: test.town, photo: test.km === undefined ? "none" : test.image ? "there" : "gone" };
}

export async function testPhoto(db: Firestore, uid: string, nowMs: number): Promise<string | null> {
  const test = (await testDoc(db, uid).get()).data() as TestDoc | undefined;
  return test && !past(test, nowMs) ? (test.image ?? null) : null;
}

/** The lot, now, so they can start again. */
export async function clearTest(db: Firestore, uid: string): Promise<void> {
  await testDoc(db, uid).delete();
}

async function findBy(db: Firestore, field: "token" | "receipt", value: string): Promise<TestDoc | null> {
  if (!isToken(value)) return null;
  const snap = await db.collection("farTests").where(field, "==", value).limit(1).get();
  return (snap.docs[0]?.data() as TestDoc | undefined) ?? null;
}

/** Null when the link isn't one of these, so the caller can look for a season's. */
export async function openTestLink(db: Firestore, token: string, nowMs: number): Promise<Answer<{ link: LinkView }> | null> {
  const test = await findBy(db, "token", token);
  if (!test) return null;
  if (past(test, nowMs)) return no(FAR_REFUSALS.closed);
  return {
    ok: true,
    link: { senderName: test.senderName, closesAt: test.expiresAt, photoGoneBy: test.expiresAt, junior: false, test: true },
  };
}

export async function takeTestPhoto(
  db: Firestore,
  token: string,
  input: PhotoInput,
  nowMs: number,
): Promise<Answer<{ kept: boolean; receipt?: string; uid: string }> | null> {
  const found = await findBy(db, "token", token);
  if (!found) return null;
  const image = cleanPhoto(input.photo);
  if (!image) return no("That photo didn't come through. Take it again.");
  const place = readPlace(input.place);
  return db.runTransaction(async (tx) => {
    const ref = testDoc(db, found.uid);
    const test = (await tx.get(ref)).data() as TestDoc | undefined;
    if (!test || test.token !== token) return no(FAR_REFUSALS.closed);
    const refusal = checkArrival({
      opensAt: test.madeAt,
      closesAt: test.expiresAt,
      arrivedAt: iso(nowMs),
      place,
      agreed: input.agreed === true,
      playerId: test.uid,
      arrivals: test.arrivals,
    });
    if (refusal) return no(FAR_REFUSALS[refusal]);
    const km = bankKm(kmBetween(test.from, place as Place));
    const arrivals = test.arrivals + 1;
    if (!beatsBanked(test.km, km)) {
      tx.update(ref, { arrivals });
      return { ok: true as const, kept: false, uid: test.uid };
    }
    const receipt = newToken();
    const { uid, senderName, from, madeAt, expiresAt } = test;
    const town = townNear(place as Place);
    tx.set(ref, { uid, token, senderName, from, madeAt, expiresAt, arrivals, km, image, receipt, ...(town ? { town } : {}) } satisfies TestDoc);
    return { ok: true as const, kept: true, receipt, uid };
  });
}

/** The friend's photo and their town, gone. True when it was one of these. */
export async function removeTestByReceipt(db: Firestore, receipt: string): Promise<boolean> {
  const found = await findBy(db, "receipt", receipt);
  if (!found) return false;
  return db.runTransaction(async (tx) => {
    const ref = testDoc(db, found.uid);
    const test = (await tx.get(ref)).data() as TestDoc | undefined;
    if (test?.receipt !== receipt) return true;
    const { uid, token, senderName, from, madeAt, expiresAt, arrivals, km } = test;
    tx.set(ref, { uid, token, senderName, from, madeAt, expiresAt, arrivals, ...(km === undefined ? {} : { km }) } satisfies TestDoc);
    return true;
  });
}

export const testReceiptIsLive = async (db: Firestore, receipt: string): Promise<boolean> => (await findBy(db, "receipt", receipt)) !== null;

/** Every one whose day is up. Run by the clock. */
export async function deleteOldTests(db: Firestore, nowMs: number): Promise<number> {
  const snap = await db.collection("farTests").where("expiresAt", "<", iso(nowMs)).limit(200).get();
  const batch = db.batch();
  snap.docs.forEach((d) => batch.delete(d.ref));
  if (!snap.empty) await batch.commit();
  return snap.size;
}
