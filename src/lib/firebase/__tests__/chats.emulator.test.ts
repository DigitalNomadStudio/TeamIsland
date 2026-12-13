/**
 * The chats end to end against the local emulators: the real server code, the
 * real database rules, several phones, and a stand-in for the notification
 * service, which has no emulator of its own.
 *
 * Skipped unless the emulators are running. To run it:
 *   firebase emulators:start --only firestore,auth --project demo-teamisland
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
 *     GCLOUD_PROJECT=demo-teamisland npx vitest run chats.emulator
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { initializeApp as initClient, deleteApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithCustomToken } from "firebase/auth";
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore as getClientDb,
  onSnapshot,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import type { Player, Season } from "@/modules/game-core";
import { roomId } from "@/modules/messaging";
import type { ChatCase } from "@/modules/admin";
import { getAdminAuth, getAdminDb } from "../admin";
import {
  casesFor,
  decideCase,
  markSeen,
  postMessage,
  reportLine,
  reviewerFor,
  startRoom,
  syncRooms,
} from "../chats-server";
import { chatPaths, type LineDoc, type MemberDoc } from "../chat-docs";
import { paths } from "../collections";
import type { PushMessage, PushSender } from "../notify-server";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
const PROJECT = process.env.GCLOUD_PROJECT ?? "demo-teamisland";
const S = `c-${Date.now()}`;
const T0 = Date.parse("2027-03-03T08:00:00.000Z");
const MIN = 60_000;

const CORAL = roomId(S, "tribe", "t1");
const BASALT = roomId(S, "tribe", "t2");
const HOST = roomId(S, "host-channel");

function player(id: string, tribeId: string): Player {
  return {
    id,
    seasonId: S,
    displayName: id[0].toUpperCase() + id.slice(1),
    role: "player",
    status: "in",
    tribeId,
    reputation: 50,
    flagsLeft: 2,
    photoConsent: true,
    paid: true,
    isTestAccount: true,
  };
}

function season(): Season {
  return {
    id: S,
    organiserId: "org",
    status: "running",
    merged: false,
    createdAt: new Date(T0).toISOString(),
    updatedAt: new Date(T0).toISOString(),
    setup: { name: "Emulator chats", hostId: "vela" },
    plan: { exileReturnPeriods: [5], periods: [] },
  } as unknown as Season;
}

/** Remembers every send. */
function fakeSender() {
  const sent: { tokens: string[]; message: PushMessage }[] = [];
  const sender: PushSender = {
    async send(tokens, message) {
      sent.push({ tokens, message });
      return { delivered: tokens.length, deadTokens: [], errors: [] };
    },
  };
  return { sender, sent };
}

const clients: FirebaseApp[] = [];

/** A phone signed in as this person, talking to the emulators under the real rules. */
async function phone(uid: string) {
  const app = initClient({ projectId: PROJECT, apiKey: "demo-key" }, `chat-${uid}-${clients.length}`);
  clients.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
  const db = getClientDb(app);
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST as string).split(":");
  connectFirestoreEmulator(db, host, Number(port));
  await signInWithCustomToken(auth, await getAdminAuth()!.createCustomToken(uid));
  return db;
}

const denied = { code: "permission-denied" };

describe.skipIf(!RUN)("the chats against the emulators", { timeout: 60_000 }, () => {
  const { sender, sent } = fakeSender();

  beforeAll(async () => {
    const db = getAdminDb()!;
    await db.doc(paths.season(S)).set(season());
    const people = [
      ["ana", "t1"],
      ["ben", "t1"],
      ["cal", "t1"],
      ["dee", "t2"],
      ["eli", "t2"],
    ];
    await Promise.all(people.map(([id, t]) => db.doc(paths.player(S, id)).set(player(id, t))));
    await db.doc(`${paths.tribes(S)}/t1`).set({ id: "t1", seasonId: S, name: "Coral", colour: "#f00", memberIds: ["ana", "ben", "cal"], merged: false });
    await db.doc(`${paths.tribes(S)}/t2`).set({ id: "t2", seasonId: S, name: "Basalt", colour: "#00f", memberIds: ["dee", "eli"], merged: false });
    // Cal and Dee have notifications on.
    await db.doc("users/cal/devices/phone").set({ token: "token-cal" });
    await db.doc("users/dee/devices/phone").set({ token: "token-dee" });
    await db.doc(chatPaths.staff("staff1")).set({ name: "On call" });
  });

  afterAll(async () => {
    await Promise.all(clients.map((a) => deleteApp(a)));
  });

  it("derives the rooms and writes one membership per person per room", async () => {
    const result = await syncRooms(getAdminDb()!, S, T0);
    expect(result.changed).toBe(true);
    // Unchanged season, nothing written.
    expect((await syncRooms(getAdminDb()!, S, T0)).changed).toBe(false);
    const ana = await phone("ana");
    const mine = await getDocs(query(collection(ana, chatPaths.members(S)), where("playerId", "==", "ana")));
    const kinds = mine.docs.map((d) => (d.data() as MemberDoc).kind).sort();
    expect(kinds).toEqual(["host-channel", "host-direct", "organiser-player", "tribe"]);
  });

  it("lets nobody read somebody else's memberships, and nobody outside a room read it", async () => {
    const ana = await phone("ana");
    await expect(getDocs(collection(ana, chatPaths.members(S)))).rejects.toMatchObject(denied);
    await expect(getDoc(doc(ana, chatPaths.member(S, `${BASALT}_dee`)))).rejects.toMatchObject(denied);
    await expect(getDocs(collection(ana, chatPaths.lines(S, BASALT)))).rejects.toMatchObject(denied);
    // Whoever runs a season where nobody reads the chats holds no tribe chat.
    const org = await phone("org");
    await expect(getDocs(collection(org, chatPaths.lines(S, CORAL)))).rejects.toMatchObject(denied);
    const stranger = await phone("stranger");
    await expect(getDoc(doc(stranger, chatPaths.room(S, CORAL)))).rejects.toMatchObject(denied);
  });

  it("refuses every write from a phone, so nothing skips the word list", async () => {
    const ana = await phone("ana");
    const line: LineDoc = {
      id: "forged",
      seasonId: S,
      roomId: CORAL,
      authorId: "ana",
      authorName: "Ana",
      body: "kys",
      sentAt: new Date(T0).toISOString(),
      status: "sent",
      attributed: true,
    };
    await expect(setDoc(doc(ana, `${chatPaths.lines(S, CORAL)}/forged`), line)).rejects.toMatchObject(denied);
    await expect(
      setDoc(doc(ana, chatPaths.member(S, `${BASALT}_ana`)), { playerId: "ana", roomId: BASALT }),
    ).rejects.toMatchObject(denied);
    await expect(getDocs(collection(ana, chatPaths.cases(S)))).rejects.toMatchObject(denied);
  });

  it("delivers a message live to the tribe, and buzzes the phones that are away", async () => {
    const cal = await phone("cal");
    const seen: string[][] = [];
    const stop = onSnapshot(collection(cal, chatPaths.lines(S, CORAL)), (snap) =>
      seen.push(snap.docs.map((d) => (d.data() as LineDoc).body)),
    );
    const result = await postMessage(getAdminDb()!, sender, "ana", S, CORAL, "We're voting Dave out. Stick with me.", T0);
    expect(result).toMatchObject({ ok: true, alerted: ["ben", "cal"] });
    await new Promise((r) => setTimeout(r, 500));
    stop();
    expect(seen[seen.length - 1]).toEqual(["We're voting Dave out. Stick with me."]);
    // Cal's phone, not Dee's in the other tribe; the alert names the room and nothing else.
    expect(sent).toHaveLength(1);
    expect(sent[0].tokens).toContain("token-cal");
    expect(sent[0].tokens).not.toContain("token-dee");
    expect(sent[0].message.body).toBe("New messages in your tribe chat.");
    expect(JSON.stringify(sent[0].message)).not.toContain("Dave");
  });

  it("does not buzz again for the next message, nor while the room is open", async () => {
    const db = getAdminDb()!;
    const second = await postMessage(db, sender, "ben", S, CORAL, "Count me in.", T0 + MIN);
    // Ana wrote first, so she had not been buzzed; Cal already was and has not looked.
    expect(second.alerted).toEqual(["ana"]);
    await markSeen(db, "cal", S, CORAL, T0 + 40 * MIN);
    const watching = await postMessage(db, sender, "ana", S, CORAL, "Good.", T0 + 41 * MIN);
    expect(watching.alerted).toEqual([]);
    const later = await postMessage(db, sender, "ana", S, CORAL, "Still there?", T0 + 50 * MIN);
    expect(later.alerted).toEqual(["cal"]);
  });

  it("refuses a post into a room that is not yours", async () => {
    const result = await postMessage(getAdminDb()!, sender, "ana", S, BASALT, "hello", T0);
    expect(result.ok).toBe(false);
  });

  it("holds a threat before it ever reaches the room, and opens a case", async () => {
    const db = getAdminDb()!;
    const result = await postMessage(db, sender, "ben", S, CORAL, "kys", T0 + 60 * MIN);
    expect(result).toMatchObject({ ok: true, held: true });
    const lines = await db.collection(chatPaths.lines(S, CORAL)).get();
    expect(lines.docs.map((d) => (d.data() as LineDoc).body)).not.toContain("kys");
    const c = (await db.doc(chatPaths.case(S, `msg-${result.id}`)).get()).data() as ChatCase;
    expect(c).toMatchObject({ status: "open", tier: "hold", held: true, notify: ["platform"], body: "kys" });
  });

  it("files a note quietly and lets a review through to the room with a case", async () => {
    const db = getAdminDb()!;
    const note = await postMessage(db, sender, "cal", S, CORAL, "bloody hot out there", T0 + 61 * MIN);
    expect((await db.doc(chatPaths.case(S, `msg-${note.id}`)).get()).data()?.status).toBe("noted");
    const review = await postMessage(db, sender, "cal", S, CORAL, "Ben, you are pathetic", T0 + 62 * MIN);
    expect(review.held).toBeUndefined();
    expect((await db.doc(chatPaths.case(S, `msg-${review.id}`)).get()).data()?.status).toBe("open");
  });

  it("takes a report on a message with no bad words, once per reporter, never your own", async () => {
    const db = getAdminDb()!;
    const posted = await postMessage(db, sender, "ben", S, CORAL, "Cal is a joke and everyone knows it", T0 + 63 * MIN);
    const id = posted.id as string;
    expect((await reportLine(db, "ben", S, CORAL, id, T0 + 64 * MIN)).ok).toBe(false);
    expect((await reportLine(db, "dee", S, CORAL, id, T0 + 64 * MIN)).ok).toBe(false);
    const first = await reportLine(db, "cal", S, CORAL, id, T0 + 64 * MIN);
    expect(first).toMatchObject({ ok: true });
    expect(first.message).toMatch(/TeamIsland team/);
    await reportLine(db, "ana", S, CORAL, id, T0 + 65 * MIN);
    const c = (await db.doc(chatPaths.case(S, `msg-${id}`)).get()).data() as ChatCase;
    expect(c.reports.map((r) => r.by)).toEqual(["cal", "ana"]);
    expect(c.sources).toEqual(["player-report"]);
  });

  it("shows the queue to us in a season nobody reads, and not to the organiser", async () => {
    const db = getAdminDb()!;
    const staff = await reviewerFor(db, "staff1", S);
    const org = await reviewerFor(db, "org", S);
    expect(staff).toMatchObject({ platform: true, organiser: false });
    const queue = await casesFor(db, staff, S);
    expect(queue.map((c) => c.tier)).toEqual(["hold", "review", "review"]);
    expect(await casesFor(db, org, S)).toEqual([]);
    expect(await casesFor(db, await reviewerFor(db, "ana", S), S)).toEqual([]);
  });

  it("removes a message, and tells the player privately through a support room", async () => {
    const db = getAdminDb()!;
    const staff = await reviewerFor(db, "staff1", S);
    const report = (await casesFor(db, staff, S)).find((c) => c.reports.length === 2) as ChatCase;
    expect((await decideCase(db, sender, await reviewerFor(db, "org", S), S, report.id, "removed", T0 + 70 * MIN)).ok).toBe(false);
    const done = await decideCase(db, sender, staff, S, report.id, "removed", T0 + 70 * MIN);
    expect(done.ok).toBe(true);
    const line = (await db.doc(`${chatPaths.lines(S, CORAL)}/${report.messageId}`).get()).data() as LineDoc;
    expect(line).toMatchObject({ status: "removed", body: "" });
    // Ben can read his support room, and the word is in it. Nobody else can.
    const support = roomId(S, "support", "ben");
    const ben = await phone("ben");
    const words = await getDocs(collection(ben, chatPaths.lines(S, support)));
    expect(words.docs.map((d) => (d.data() as LineDoc).authorName)).toEqual(["The TeamIsland team"]);
    const cal = await phone("cal");
    await expect(getDocs(collection(cal, chatPaths.lines(S, support)))).rejects.toMatchObject(denied);
    // A second go at a closed case is refused.
    expect((await decideCase(db, sender, staff, S, report.id, "warned", T0 + 71 * MIN)).ok).toBe(false);
  });

  it("sends a held message after all when there was nothing wrong with it", async () => {
    const db = getAdminDb()!;
    const staff = await reviewerFor(db, "staff1", S);
    const hold = (await casesFor(db, staff, S)).find((c) => c.tier === "hold") as ChatCase;
    await decideCase(db, sender, staff, S, hold.id, "no-action", T0 + 72 * MIN);
    const line = (await db.doc(`${chatPaths.lines(S, CORAL)}/${hold.messageId}`).get()).data() as LineDoc;
    expect(line).toMatchObject({ status: "sent", body: "kys" });
  });

  it("evacuates: the player goes, the host says so without saying why, and the tribe chat closes to them", async () => {
    const db = getAdminDb()!;
    const staff = await reviewerFor(db, "staff1", S);
    const review = (await casesFor(db, staff, S))[0];
    expect(review.authorId).toBe("cal");
    expect(review.notesAgainstAuthor).toBe(1);
    const done = await decideCase(db, sender, staff, S, review.id, "evacuated", T0 + 73 * MIN);
    expect(done.ok).toBe(true);
    const cal = (await db.doc(paths.player(S, "cal")).get()).data() as Player;
    expect(cal.status).toBe("evacuated");
    expect(cal.tribeId).toBeUndefined();
    const announced = (await db.collection(chatPaths.lines(S, HOST)).get()).docs.map((d) => d.data() as LineDoc);
    expect(announced).toHaveLength(1);
    expect(announced[0]).toMatchObject({ authorId: "host", subject: "Cal" });
    expect(announced[0].body).not.toMatch(/pathetic|report|chat/i);
    // The announcement buzzes the season like any host message.
    const buzzes = (await db.collection(chatPaths.alerts(S)).where("kind", "==", "host-channel").get()).docs;
    expect(buzzes.map((d) => d.data().to).flat()).toEqual(expect.arrayContaining(["ana", "dee"]));
    const phoneCal = await phone("cal");
    await expect(getDocs(collection(phoneCal, chatPaths.lines(S, CORAL)))).rejects.toMatchObject(denied);
    const tribe = (await db.doc(`${paths.tribes(S)}/t1`).get()).data();
    expect(tribe?.memberIds).toEqual(["ana", "ben"]);
  });

  it("starts a private chat once, whichever of the two asks", async () => {
    const db = getAdminDb()!;
    const one = await startRoom(db, "ana", S, "private", ["dee"], T0 + 80 * MIN);
    const two = await startRoom(db, "dee", S, "private", ["ana"], T0 + 81 * MIN);
    expect(one.ok).toBe(true);
    expect(two.roomId).toBe(one.roomId);
    expect((await startRoom(db, "ana", S, "private", ["cal"], T0)).ok).toBe(false);
    await postMessage(db, sender, "dee", S, one.roomId as string, "Just us?", T0 + 82 * MIN);
    const ana = await phone("ana");
    const lines = await getDocs(collection(ana, chatPaths.lines(S, one.roomId as string)));
    expect(lines.size).toBe(1);
    const eli = await phone("eli");
    await expect(getDocs(collection(eli, chatPaths.lines(S, one.roomId as string)))).rejects.toMatchObject(denied);
  });

  it("takes a live tribe chat off a player whose torch goes out", async () => {
    const db = getAdminDb()!;
    await db.doc(paths.player(S, "eli")).set({ status: "exile", leftAtPeriod: 1 }, { merge: true });
    await syncRooms(db, S, T0 + 90 * MIN);
    const eli = await phone("eli");
    await expect(getDocs(collection(eli, chatPaths.lines(S, BASALT)))).rejects.toMatchObject(denied);
    const exile = await getDocs(query(collection(eli, chatPaths.members(S)), where("playerId", "==", "eli")));
    expect(exile.docs.map((d) => (d.data() as MemberDoc).kind)).toContain("exile");
  });
});
