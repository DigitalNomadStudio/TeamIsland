/**
 * Feedback for Claude against the local emulator: what is kept, and who can read it.
 * Skipped unless it is running, the same as test-season.emulator.
 */
import { describe, expect, it } from "vitest";
import { getAdminDb } from "../admin";
import { changeDoor } from "../door-server";
import { answerFeedbackFor, feedbackFor, saveFeedbackFor, saveGuestFeedbackFor } from "../feedback-server";
import { makeTestSeason } from "../test-season-server";
import { takeSpot } from "@/modules/game-core";

const RUN = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const NOW = Date.parse("2026-12-27T03:00:00.000Z");

describe.skipIf(!RUN)("feedback", { timeout: 60_000 }, () => {
  it("is shared by two people who test together, and nobody else", async () => {
    const db = getAdminDb()!;
    const run = Math.random().toString(36).slice(2, 8);
    const [one, two, three] = [`fb-one-${run}`, `fb-two-${run}`, `fb-three-${run}`];
    const made = await makeTestSeason(db, one, { name: "Sam", photoConsent: true, startDate: "2026-12-28" }, NOW);
    const id = made.seasonId!;
    const joined = await changeDoor(db, null, id, NOW, (w) =>
      takeSpot(w, made.code!, { userId: two, displayName: "Alex", photoConsent: true }, NOW),
    );
    expect(joined.ok).toBe(true);

    const save = (uid: string, path: string) =>
      saveFeedbackFor(db, { uid, name: "Account name" }, { text: "Bigger", kind: "change", path }, NOW);
    expect(await save(one, `/season/${id}/council`)).toEqual({ ok: true });
    expect(await save(two, "/try/A107")).toEqual({ ok: true });
    expect(await save(three, "/try")).toEqual({ ok: true });

    // Other runs leave notes on the challenges behind, so these look at this run's people only.
    const from = async (uid: string) => (await feedbackFor(db, uid)).filter((n) => n.authorId.endsWith(run));
    const seen = await from(one);
    expect(seen).toHaveLength(2);
    expect(seen.find((n) => n.authorId === one)).toMatchObject({ authorName: "Sam", page: "Tribal council", seasonId: id });
    expect(seen.find((n) => n.authorId === two)).toMatchObject({ challenge: { id: "A107", name: "Buried Treasure" } });
    expect(await from(two)).toHaveLength(2);
    expect(await feedbackFor(db, three)).toHaveLength(1);

    const theirs = seen.find((n) => n.authorId === two)!;
    expect((await answerFeedbackFor(db, three, theirs.id, "done", "", NOW)).ok).toBe(false);
    expect((await answerFeedbackFor(db, one, theirs.id, "nonsense", "", NOW)).ok).toBe(false);
    expect(await answerFeedbackFor(db, one, theirs.id, "done", "Made it bigger", NOW)).toEqual({ ok: true });
    expect((await feedbackFor(db, two)).find((n) => n.id === theirs.id)).toMatchObject({ status: "done", answer: "Made it bigger" });
  });

  it("takes a note on a challenge from anybody, and shows it to people who have run a test season", async () => {
    const db = getAdminDb()!;
    const run = Math.random().toString(36).slice(2, 8);
    const [tester, friend, stranger] = [`fb-tester-${run}`, `fb-friend-${run}`, `fb-stranger-${run}`];
    await makeTestSeason(db, tester, { name: "Sam", photoConsent: true, startDate: "2026-12-28" }, NOW);
    // Long ago, so runs of this never add up to a day's worth.
    const at = Date.parse("2020-01-01T00:00:00.000Z") + Math.floor(Math.random() * 1e11);
    const say = (text: string, path: string) => ({ text: `${text} ${run}`, kind: "idea", path });

    expect(await saveGuestFeedbackFor(db, " Kim ", say("Slower crabs", "/try/A113"), at)).toEqual({ ok: true });
    expect(await saveFeedbackFor(db, { uid: friend, name: "Lee" }, say("More eels", "/try/A112"), at)).toEqual({ ok: true });
    const seen = (await feedbackFor(db, tester)).filter((n) => n.text.endsWith(run));
    expect(seen.map((n) => [n.authorName, n.challenge?.name]).sort()).toEqual([
      ["Kim (not signed in)", "Hidden Crabs"],
      ["Lee", "Free the Eels"],
    ]);
    const kims = seen.find((n) => n.authorId === "guest")!;
    expect(await answerFeedbackFor(db, tester, kims.id, "done", "", NOW)).toEqual({ ok: true });

    // Somebody who has never tested reads their own and no more.
    expect(await feedbackFor(db, stranger)).toEqual([]);
    expect((await feedbackFor(db, friend)).every((n) => n.authorId === friend)).toBe(true);
    expect((await answerFeedbackFor(db, stranger, kims.id, "open", "", NOW)).ok).toBe(false);
  });

  it("takes nothing from a guest about any other page, or anything too long", async () => {
    const db = getAdminDb()!;
    for (const path of ["/", "/try", "/try/nope", "/setup", "/season/s1/challenges/p1-0", "/play/A113"]) {
      expect((await saveGuestFeedbackFor(db, "Kim", { text: "Hi", kind: "idea", path }, NOW)).ok, path).toBe(false);
    }
    expect((await saveGuestFeedbackFor(db, "Kim", { text: "x".repeat(1501), kind: "idea", path: "/try/A113" }, NOW)).ok).toBe(false);
  });

  it("stops taking them from guests once a day is full", async () => {
    const db = getAdminDb()!;
    // A day of its own, a long way from any other run's.
    const at = Date.parse("2040-01-01T00:00:00.000Z") + Math.floor(Math.random() * 1e12);
    const batch = db.batch();
    for (let i = 0; i < 200; i++) {
      const ref = db.collection("feedback").doc();
      batch.create(ref, { id: ref.id, authorId: "fb-flood", path: "/x", createdAt: new Date(at - i * 1000).toISOString() });
    }
    await batch.commit();
    expect((await saveGuestFeedbackFor(db, "Kim", { text: "One more", kind: "idea", path: "/try/A113" }, at)).ok).toBe(false);
    const mine = await db.collection("feedback").where("authorId", "==", "fb-flood").get();
    const tidy = db.batch();
    mine.docs.forEach((d) => tidy.delete(d.ref));
    await tidy.commit();
  });
});
