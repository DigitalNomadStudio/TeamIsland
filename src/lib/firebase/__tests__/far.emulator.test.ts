/**
 * Faraway Friends end to end against the local database: a season that draws it, links made,
 * photos coming back from people with no account, the tribes added up, the loser sent to
 * council, and everything we said we'd throw away thrown away.
 *
 * Skipped unless the emulator is running. See bunker.emulator.test.ts for how to run it.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { defaultSetup, planSeason, type Player, type Season } from "@/modules/game-core";
import {
  FAR_HOURS,
  JUNIOR_CHALLENGES,
  entryIdFor,
  farTally,
  instanceFromPick,
  instanceIdFor,
  pickChallenges,
  type ChallengeInstance,
  type Entry,
  type PickedChallenge,
} from "@/modules/challenge-engine";
import { getAdminDb } from "../admin";
import { enterFor, openDueChallenges, proofDoc } from "../challenges-server";
import { paths } from "../collections";
import { weekResultFor } from "../councils-server";
import {
  deleteOldPhotos,
  deleteSeasonPhotos,
  farPhotoFor,
  farReveal,
  forgetPlaces,
  letPhotoThrough,
  makeCameraLink,
  myFar,
  openCameraLink,
  overseerView,
  receiptIsLive,
  removeByReceipt,
  setStartTown,
  takeContactPhoto,
  takeDownFarPhoto,
} from "../far-server";
import { announceWeek } from "../week-server";

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const STORAGE = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || "demo-teamisland";
const HOUR = 3_600_000;

const setup = { ...defaultSetup({ playerCount: 20, startDate: "2027-02-01", finalistCount: 3 }), hostId: "vela" };
const plan = planSeason(setup);
const drawFor = (seed: string) =>
  pickChallenges({ plan, packIds: setup.packIds, playerCount: 20, unit: "week", photoConsentComplete: true, pairsPossible: true, seed });
/** The draw is seeded on the season's id, so look for an id that deals this one. */
const SEASON = Array.from({ length: 400 }, (_, i) => `far-${Date.now()}-${i}`).find((id) =>
  drawFor(id).picks.some((p) => p.challengeId === "A104"),
)!;
const pick = drawFor(SEASON).picks.find((p) => p.challengeId === "A104") as PickedChallenge;
const I = instanceIdFor(pick);
const opensAt = Date.parse(pick.opensAt);
const closesAt = Date.parse(pick.deadlineAt);

const NEWCASTLE = { lat: -32.92712, lng: 151.77689, accuracy: 10 };
const OSLO = { lat: 59.911, lng: 10.753, accuracy: 20 };
const PERTH = { lat: -31.952, lng: 115.861, accuracy: 20 };
const ACROSS_TOWN = { lat: -32.96, lng: 151.7, accuracy: 20 };

/** The smallest thing that is a photo, with a place hidden in it. */
function photo(tag: number): string {
  const exif = [..."Exif GPS -32.927"].map((c) => c.charCodeAt(0));
  const bytes = [0xff, 0xd8, 0xff, 0xe1, 0, exif.length + 2, ...exif, 0xff, 0xda, 0, 3, 1, tag, 0xff, 0xd9];
  return `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;
}

const person = (id: string, tribeId: string, over: Partial<Player> = {}): Player => ({
  id, seasonId: SEASON, displayName: `${id[0].toUpperCase()}${id.slice(1)} Surname`, role: "player", tribeId, status: "in",
  reputation: 50, flagsLeft: 2, photoConsent: true, paid: true, isTestAccount: true, ...over,
});

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
/** The emulator takes an unsigned token, so a test can be anybody. */
function tokenFor(uid: string): string {
  const now = Math.floor(Date.now() / 1000);
  return `${part({ alg: "none", typ: "JWT" })}.${part({ iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: uid, user_id: uid, iat: now, exp: now + 3600 })}.`;
}

describe.skipIf(!HOST)("Faraway Friends, end to end", () => {
  const db = getAdminDb()!;
  const entryOf = async (id: string) => (await db.doc(`${paths.entries(SEASON)}/${entryIdFor(I, id)}`).get()).data() as Entry | undefined;
  const link = async (id: string, at = opensAt + HOUR, place: unknown = NEWCASTLE) => {
    const answer = await makeCameraLink(db, id, SEASON, I, place, at);
    if (!answer.ok) throw new Error(answer.message);
    return answer.token;
  };
  const send = (token: string, place: unknown, helper: string, at = opensAt + 2 * HOUR, over = {}) =>
    takeContactPhoto(db, token, { photo: photo(helper.length), place, agreed: true, helper, ...over }, at);

  beforeAll(async () => {
    await db.doc(paths.season(SEASON)).set({ id: SEASON, status: "running", organiserId: "org", merged: false, setup, plan } as unknown as Season);
    // Five against four.
    for (const id of ["ana", "bo", "cas", "dev", "eve"]) await db.doc(paths.player(SEASON, id)).set(person(id, "t1"));
    for (const id of ["wes", "xi", "yan", "zoe"]) await db.doc(paths.player(SEASON, id)).set(person(id, "t2"));
    await db.doc(paths.player(SEASON, "ivy")).set(person("ivy", "t1", { status: "exile", role: "offsider" }));
    for (const [id, name] of [["t1", "Kauri"], ["t2", "Tide"]]) {
      await db.doc(`${paths.tribes(SEASON)}/${id}`).set({ id, name, seasonId: SEASON, colour: "#fff", merged: false, memberIds: [] });
    }
  });

  it("makes no link before it opens, then opens for exactly a day", async () => {
    expect((await makeCameraLink(db, "ana", SEASON, I, NEWCASTLE, opensAt - 1)).ok).toBe(false);
    expect(await openDueChallenges(db, SEASON, opensAt)).toContain(I);
    const instance = (await db.doc(`${paths.challenges(SEASON)}/${I}`).get()).data() as ChallengeInstance;
    expect(Date.parse(instance.deadlineAt) - Date.parse(instance.opensAt)).toBe(FAR_HOURS * HOUR);
    expect(instance.twist).toBeUndefined();
  });

  it("needs a position to make one, and gives each player one link of their own", async () => {
    expect(await makeCameraLink(db, "ana", SEASON, I, null, opensAt + HOUR)).toMatchObject({ ok: false });
    expect(await makeCameraLink(db, "stranger", SEASON, I, NEWCASTLE, opensAt + HOUR)).toMatchObject({ ok: false });
    const first = await link("ana");
    expect(first).toMatch(/^[\w-]{43}$/);
    // Asking again from somewhere else is the same link, measured from the same spot.
    expect(await link("ana", opensAt + 2 * HOUR, PERTH)).toBe(first);
    expect(await link("bo")).not.toBe(first);
    const kept = (await db.doc(`cameraLinks/${SEASON}_${I}_ana`).get()).data();
    expect(kept?.from).toEqual({ lat: -32.927, lng: 151.777 });
  });

  it("tells whoever opens it a first name and what happens to the photo, and nothing else", async () => {
    const answer = await openCameraLink(db, await link("ana"), opensAt + HOUR);
    if (!answer.ok) throw new Error(answer.message);
    expect(Object.keys(answer.link).sort()).toEqual(["closesAt", "junior", "photoGoneBy", "senderName"]);
    expect(answer.link).toMatchObject({ senderName: "Ana", closesAt: pick.deadlineAt, junior: false });
    expect(JSON.stringify(answer)).not.toMatch(/Surname|Kauri|Tide|far-/);
  });

  it("gives a made-up link and a finished one the same answer", async () => {
    const made = await openCameraLink(db, "A".repeat(43), opensAt + HOUR);
    const late = await openCameraLink(db, await link("ana"), closesAt + 1);
    expect(made).toEqual(late);
    expect(made.ok).toBe(false);
    for (const bad of ["", "short", "../../seasons", "A".repeat(44)]) expect((await openCameraLink(db, bad, opensAt)).ok).toBe(false);
    expect((await send("A".repeat(43), OSLO, "nobody")).ok).toBe(false);
  });

  it("won't take a score typed in by a phone", async () => {
    expect((await enterFor(db, "ana", SEASON, I, { score: 19_999 }, opensAt + HOUR)).ok).toBe(false);
    expect(await entryOf("ana")).toBeUndefined();
  });

  let anaReceipt = "";
  it("banks the kilometres, and writes down the town and never the spot", async () => {
    const token = await link("ana");
    expect(await send(token, null, "cousin")).toMatchObject({ ok: false });
    expect(await send(token, PERTH, "cousin", undefined, { agreed: false })).toMatchObject({ ok: false });
    expect(await send(token, PERTH, "cousin", undefined, { photo: "data:image/jpeg;base64,bm90IGEgcGhvdG8=" })).toMatchObject({ ok: false });
    const got = await send(token, PERTH, "cousin");
    expect(got).toMatchObject({ ok: true, kept: true, km: 3356 });
    const entry = await entryOf("ana");
    expect(entry).toMatchObject({ score: 3356, status: "scored", tribeId: "t1" });
    expect(entry?.stamp.gps).toBeUndefined();
    expect((await proofDoc(db, SEASON, entryIdFor(I, "ana")).get()).data()).not.toHaveProperty("held");

    // Not on the entry, the photo, the link or anywhere in the season, inside the file or out of it.
    const everything = JSON.stringify([
      entry,
      (await proofDoc(db, SEASON, entryIdFor(I, "ana")).get()).data(),
      (await db.doc(`cameraLinks/${SEASON}_${I}_ana`).get()).data(),
      (await db.collection("photoReceipts").where("seasonId", "==", SEASON).get()).docs.map((d) => d.data()),
      (await db.collection("cameraHelpers").get()).docs.map((d) => d.data()),
    ]);
    expect(everything).not.toMatch(/115\.8|31\.95/);
    expect((await proofDoc(db, SEASON, entryIdFor(I, "ana")).get()).data()!.town).toMatch(/Perth.*Australia$/);
    const image = (await proofDoc(db, SEASON, entryIdFor(I, "ana")).get()).data()!.image as string;
    expect(Buffer.from(image.split(",")[1], "base64").toString("latin1")).not.toMatch(/GPS/);
  });

  it("counts the longer of two, and doesn't keep the shorter one", async () => {
    const token = await link("ana");
    const longer = await send(token, OSLO, "penfriend", opensAt + 3 * HOUR);
    expect(longer).toMatchObject({ ok: true, kept: true });
    if (longer.ok) anaReceipt = longer.receipt!;
    expect((await entryOf("ana"))?.score).toBeGreaterThan(15_000);
    const image = (await proofDoc(db, SEASON, entryIdFor(I, "ana")).get()).data()!.image;
    expect(await send(token, ACROSS_TOWN, "neighbour", opensAt + 4 * HOUR)).toMatchObject({ ok: true, kept: false });
    expect((await entryOf("ana"))?.score).toBeGreaterThan(15_000);
    expect((await proofDoc(db, SEASON, entryIdFor(I, "ana")).get()).data()!.image).toBe(image);
  });

  it("lets one person help one player", async () => {
    const answer = await send(await link("bo"), OSLO, "penfriend", opensAt + 5 * HOUR);
    expect(answer).toMatchObject({ ok: false });
    expect(answer.ok ? "" : answer.message).toMatch(/somebody else/);
    expect(await entryOf("bo")).toBeUndefined();
  });

  it("settles two arriving at the same moment", async () => {
    const token = await link("wes");
    await Promise.all([send(token, PERTH, "one"), send(token, OSLO, "two-two"), send(token, ACROSS_TOWN, "three-three")]);
    expect((await entryOf("wes"))?.score).toBeGreaterThan(15_000);
    // And the same person on two links at once only gets through on one of them.
    const [cas, xi] = [await link("cas"), await link("xi")];
    const both = await Promise.all([send(cas, ACROSS_TOWN, "same-person"), send(xi, ACROSS_TOWN, "same-person")]);
    expect(both.filter((a) => a.ok)).toHaveLength(1);
    // The local database makes clashing writes wait their turn, which takes a few seconds.
  }, 60_000);

  it("keeps photos to this season: your own now, everybody's once it closes", async () => {
    const ana = entryIdFor(I, "ana");
    expect(await farPhotoFor(db, "ana", SEASON, ana, opensAt + 6 * HOUR)).toMatch(/^data:image/);
    expect(await farPhotoFor(db, "zoe", SEASON, ana, opensAt + 6 * HOUR)).toBeNull();
    expect(await farPhotoFor(db, "zoe", SEASON, ana, closesAt + 1)).toMatch(/^data:image/);
  });

  it("takes nothing once the day is up", async () => {
    expect((await send(await link("zoe"), OSLO, "too-late", closesAt + 1)).ok).toBe(false);
    expect(await entryOf("zoe")).toBeUndefined();
  });

  it("adds up the tribes, and that decides who goes to council", async () => {
    const season = { ...((await db.doc(paths.season(SEASON)).get()).data() as Season), id: SEASON };
    expect((await weekResultFor(db, season, pick.periodIndex, closesAt)).losingTribeId).toBeDefined();
    const entries = (await db.collection(paths.entries(SEASON)).where("instanceId", "==", I).get()).docs.map((d) => d.data() as Entry);
    const instance = (await db.doc(`${paths.challenges(SEASON)}/${I}`).get()).data() as ChallengeInstance;
    const tally = farTally({
      players: Object.entries(instance.tribeOf!).map(([id, tribeId]) => ({ id, tribeId })),
      km: Object.fromEntries(entries.map((e) => [e.playerId, e.score as number])),
      tribeIds: instance.tribeIds!,
    });
    expect(tally.best).toBe(4);
    const week = await weekResultFor(db, season, pick.periodIndex, closesAt + 1);
    expect(week.winningTribeId).toBe(tally.tribes[0].tribeId);
  });

  it("reveals it player by player once it closes, counting the same number from each tribe", async () => {
    const instance = { ...((await db.doc(`${paths.challenges(SEASON)}/${I}`).get()).data() as ChallengeInstance), id: I };
    const look = (uid: string, at = closesAt + 1) => farReveal(db, uid, SEASON, instance, at);
    expect(await look("ana", closesAt - 1)).toBeNull();

    const shown = (await look("ana"))!;
    expect(shown.best).toBe(4);
    // Five against four, so nobody in exile is in it and no tribe has more than four counted.
    expect(shown.lines).toHaveLength(9);
    for (const t of shown.tribes) {
      const counted = shown.lines.filter((l) => l.tribeId === t.id && l.counts);
      expect(counted.length).toBeLessThanOrEqual(4);
      expect(t.km).toBeCloseTo(counted.reduce((sum, l) => sum + (l.km ?? 0), 0), 1);
    }
    const line = (r: typeof shown, id: string) => r.lines.find((l) => l.entryId === entryIdFor(I, id))!;
    expect(line(shown, "ana")).toMatchObject({ mine: true, photo: "there", canTakeDown: true });
    expect(line(shown, "wes")).toMatchObject({ mine: false, photo: "there", canTakeDown: false });
    expect(line(shown, "zoe")).toMatchObject({ photo: "none", canTakeDown: false });
    expect(line(shown, "zoe").km ?? 0).toBe(0);
    // Two from the same place both say so.
    expect(line(shown, "ana").town).toMatch(/Oslo.*Norway$/);
    expect(line(shown, "wes").town).toBe(line(shown, "ana").town);
    expect(line(shown, "zoe").town).toBeUndefined();
    expect(line((await look("org"))!, "wes").canTakeDown).toBe(true);
    // A place never comes down with it, for anybody.
    expect(JSON.stringify(shown)).not.toMatch(/lat|lng|151\.7|32\.92/);

    // Struck out by the bunker: still in the list, worth nothing.
    const ana = db.doc(`${paths.entries(SEASON)}/${entryIdFor(I, "ana")}`);
    const before = (await ana.get()).data()!;
    await ana.update({ status: "struck" });
    const struck = (await look("bo"))!;
    expect(line(struck, "ana")).toMatchObject({ struck: true, km: null });
    expect(struck.tribes.find((t) => t.id === "t1")!.km).toBeLessThan(shown.tribes.find((t) => t.id === "t1")!.km);
    await ana.set(before);
  });

  it("has the host say who lost when the day is up, not on the usual Monday", async () => {
    expect(await announceWeek(db, null, SEASON, closesAt - 1)).toEqual([]);
    const said = await announceWeek(db, null, SEASON, closesAt + 60_000);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/(Kauri|Tide) goes to council/);
  });

  it("forgets where every player was as soon as it closes", async () => {
    await forgetPlaces(db, closesAt);
    expect((await db.doc(`cameraLinks/${SEASON}_${I}_ana`).get()).exists).toBe(true);
    expect(await forgetPlaces(db, closesAt + 1)).toBeGreaterThan(0);
    expect((await db.collection("cameraLinks").where("seasonId", "==", SEASON).get()).empty).toBe(true);
    expect(JSON.stringify((await db.collection(paths.entries(SEASON)).get()).docs.map((d) => d.data()))).not.toMatch(/151\.7|32\.92/);
    // The result still stands, and the link is as dead as one that never was.
    expect((await myFar(db, "ana", SEASON, I)).km).toBeGreaterThan(15_000);
  });

  it("takes a photo down when the person in it asks, and the kilometres stay", async () => {
    expect(await receiptIsLive(db, anaReceipt)).toBe(true);
    await removeByReceipt(db, "A".repeat(43));
    await removeByReceipt(db, anaReceipt);
    expect(await receiptIsLive(db, anaReceipt)).toBe(false);
    expect(await farPhotoFor(db, "ana", SEASON, entryIdFor(I, "ana"), closesAt + HOUR)).toBeNull();
    const left = (await proofDoc(db, SEASON, entryIdFor(I, "ana")).get()).data();
    expect(left).not.toHaveProperty("image");
    expect(left).not.toHaveProperty("town");
    expect(await myFar(db, "ana", SEASON, I)).toMatchObject({ photo: "gone" });
    expect((await entryOf("ana"))?.score).toBeGreaterThan(15_000);
  });

  it("lets the player or whoever runs the season take one down, and nobody else", async () => {
    const wes = entryIdFor(I, "wes");
    expect((await takeDownFarPhoto(db, "ana", SEASON, wes)).ok).toBe(false);
    expect((await takeDownFarPhoto(db, "ivy", SEASON, wes)).ok).toBe(true);
    expect((await takeDownFarPhoto(db, "wes", SEASON, wes)).ok).toBe(false);
    // The town stays, or taking the photo down would be the way to hide it. The contact can still remove it.
    const stub = (await proofDoc(db, SEASON, wes).get()).data()!;
    expect(stub).not.toHaveProperty("image");
    expect(stub.town).toMatch(/Norway$/);
    expect(await receiptIsLive(db, stub.receipt)).toBe(true);
    await removeByReceipt(db, stub.receipt);
    expect((await proofDoc(db, SEASON, wes).get()).data()).not.toHaveProperty("town");
    expect(await receiptIsLive(db, stub.receipt)).toBe(false);
  });

  it("deletes what's left on its date, or sooner if asked", async () => {
    const left = () => db.collection("photoReceipts").where("seasonId", "==", SEASON).get();
    const [one] = (await left()).docs;
    const { deleteAfter, entryId } = one.data() as { deleteAfter: string; entryId: string };
    expect(Date.parse(deleteAfter)).toBeGreaterThan(Date.parse(plan.periods.at(-2)!.council!.at));
    await deleteOldPhotos(db, Date.parse(deleteAfter) - 1);
    expect((await left()).empty).toBe(false);
    expect(await deleteSeasonPhotos(db, SEASON)).toBe(1);
    expect((await proofDoc(db, SEASON, entryId).get()).exists).toBe(false);
    await one.ref.set(one.data());
    // Not exactly one: an earlier run of this file may have left its own behind.
    expect(await deleteOldPhotos(db, Date.parse(deleteAfter))).toBeGreaterThan(0);
    expect((await left()).empty).toBe(true);
  });

  it("shows no phone any of it directly, signed in or not", async () => {
    const entry = entryIdFor(I, "ana");
    const doors = ["cameraLinks/x", "cameraHelpers/x", "photoReceipts/x", "cameraLinks", "photoReceipts",
      `${paths.season(SEASON)}/entryProofs/${entry}`, `${paths.entries(SEASON)}/${entry}`, `${paths.season(SEASON)}/farawayFriends/startTown`];
    for (const path of doors) {
      for (const uid of ["ana", "org", null]) {
        const got = await fetch(`http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, {
          headers: uid ? { Authorization: `Bearer ${tokenFor(uid)}` } : {},
        });
        expect(got.status, `${uid} ${path}`).toBe(403);
      }
    }
  });

  it.skipIf(!STORAGE)("hands no entry photo to somebody for just being signed in", async () => {
    for (const uid of ["ana", "stranger"]) {
      const got = await fetch(`http://${STORAGE}/v0/b/${PROJECT}.appspot.com/o/${encodeURIComponent(`games/${SEASON}/entries/x.jpg`)}`, {
        headers: { Authorization: `Firebase ${tokenFor(uid)}` },
      });
      expect(got.status, uid).toBe(403);
    }
  });

  describe("the junior version", () => {
    const J = "p9-0";
    const on = { juniorApproved: true };
    const at = opensAt + HOUR;

    beforeAll(async () => {
      const instance = instanceFromPick({
        pick: { ...pick, periodIndex: 9, challengeId: "A104J" }, seasonId: SEASON, challenge: JUNIOR_CHALLENGES[0],
        inPlay: [{ id: "cas", tribeId: "t1" }, { id: "zoe", tribeId: "t2" }], merged: false,
      });
      await db.doc(`${paths.challenges(SEASON)}/${J}`).set(instance);
    });

    it("won't make a link while the switch is off, even with the challenge sitting there", async () => {
      expect((await makeCameraLink(db, "cas", SEASON, J, NEWCASTLE, at)).ok).toBe(false);
      expect((await enterFor(db, "cas", SEASON, J, { score: 1 }, at)).ok).toBe(false);
    });

    let token = "";
    it("measures from the organiser's town, and drops a child's position if one is sent", async () => {
      expect(await makeCameraLink(db, "cas", SEASON, J, NEWCASTLE, at, on)).toMatchObject({ ok: false });
      expect((await setStartTown(db, "cas", SEASON, "Newcastle", NEWCASTLE)).ok).toBe(false);
      expect((await setStartTown(db, "org", SEASON, "Newcastle", NEWCASTLE)).ok).toBe(true);
      const made = await makeCameraLink(db, "cas", SEASON, J, PERTH, at, on);
      if (!made.ok) throw new Error(made.message);
      token = made.token;
      expect((await db.doc(`cameraLinks/${SEASON}_${J}_cas`).get()).data()?.from).toEqual({ lat: -32.9, lng: 151.8 });
      expect((await openCameraLink(db, token, at)).ok).toBe(false);
      expect(await openCameraLink(db, token, at, on)).toMatchObject({ ok: true, link: { junior: true } });
    });

    it("shows the photo to whoever runs the season first, and to no player until they say so", async () => {
      const got = await takeContactPhoto(db, token, { photo: photo(9), place: PERTH, agreed: true, helper: "nan" }, at, on);
      expect(got).toMatchObject({ ok: true, kept: true });
      const id = entryIdFor(J, "cas");
      expect((await proofDoc(db, SEASON, id).get()).data()).not.toHaveProperty("town");
      for (const uid of ["cas", "zoe"]) expect(await farPhotoFor(db, uid, SEASON, id, closesAt + 1)).toBeNull();
      expect((await myFar(db, "cas", SEASON, J)).photo).toBe("held");
      expect(await overseerView(db, "cas", SEASON, J)).toBeNull();
      expect((await overseerView(db, "ivy", SEASON, J))?.waiting).toHaveLength(1);
      expect((await letPhotoThrough(db, "cas", SEASON, id)).ok).toBe(false);
      expect((await letPhotoThrough(db, "org", SEASON, id)).ok).toBe(true);
      expect(await farPhotoFor(db, "zoe", SEASON, id, closesAt + 1)).toMatch(/^data:image/);
    });
  });
});
