/**
 * Feedback for Claude against the local emulator: what is kept, and who can read it.
 * Skipped unless it is running, the same as test-season.emulator.
 */
import { describe, expect, it } from "vitest";
import { getAdminDb } from "../admin";
import { changeDoor } from "../door-server";
import { answerFeedbackFor, feedbackFor, saveFeedbackFor } from "../feedback-server";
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

    const seen = await feedbackFor(db, one);
    expect(seen).toHaveLength(2);
    expect(seen.find((n) => n.authorId === one)).toMatchObject({ authorName: "Sam", page: "Tribal council", seasonId: id });
    expect(seen.find((n) => n.authorId === two)).toMatchObject({ challenge: { id: "A107", name: "Buried Treasure" } });
    expect(await feedbackFor(db, two)).toHaveLength(2);
    expect(await feedbackFor(db, three)).toHaveLength(1);

    const theirs = seen.find((n) => n.authorId === two)!;
    expect((await answerFeedbackFor(db, three, theirs.id, "done", "", NOW)).ok).toBe(false);
    expect((await answerFeedbackFor(db, one, theirs.id, "nonsense", "", NOW)).ok).toBe(false);
    expect(await answerFeedbackFor(db, one, theirs.id, "done", "Made it bigger", NOW)).toEqual({ ok: true });
    expect((await feedbackFor(db, two)).find((n) => n.id === theirs.id)).toMatchObject({ status: "done", answer: "Made it bigger" });
  });
});
