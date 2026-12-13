import { describe, expect, it } from "vitest";
import { reportMessage, screenMessage, type ScreeningContext } from "@/modules/messaging";
import {
  AUTHOR_NOTES,
  addReport,
  caseId,
  closeCase,
  mayHandle,
  needsCheckIn,
  notesAgainst,
  openCase,
  queueFor,
  supportPlayerIds,
} from "../cases";
import type { ChatCase, Reviewer } from "../types";

const AT = "2027-02-10T20:05:00.000Z";
const LATER = "2027-02-10T21:00:00.000Z";
const NOBODY: ScreeningContext = { oversight: "nobody", junior: false };
const CHAPERONED: ScreeningContext = { oversight: "organiser", junior: false };
const JUNIOR: ScreeningContext = { oversight: "organiser", junior: true };

const organiser: Reviewer = { uid: "org", organiser: true, platform: false };
const us: Reviewer = { uid: "staff", organiser: false, platform: true };
const stranger: Reviewer = { uid: "x", organiser: false, platform: false };

const message = (id: string, body: string, authorId = "ben") => ({
  id,
  seasonId: "s1",
  roomId: "s1:tribe:t1",
  authorId,
  body,
  sentAt: AT,
});

function fromWords(id: string, body: string, context: ScreeningContext, authorId = "ben"): ChatCase {
  const flag = screenMessage(body, context);
  if (!flag) throw new Error("the fixture should trip the list");
  return openCase({ message: message(id, body, authorId), roomKind: "tribe", authorName: "Ben", flag, at: AT });
}

function reported(id: string, body: string, context: ScreeningContext, by = "cal", existing: ChatCase | null = null) {
  return addReport(existing, {
    message: message(id, body),
    roomKind: "tribe",
    authorName: "Ben",
    flag: reportMessage(body, context),
    at: LATER,
    reportedBy: by,
  });
}

describe("opening a case", () => {
  it("keys a case by its message, so one message is one case", () => {
    expect(caseId("m1")).toBe("msg-m1");
    expect(fromWords("m1", "you are pathetic", NOBODY).id).toBe("msg-m1");
  });

  it("files a word-list note quietly: counted, nobody alerted, never in the queue", () => {
    const c = fromWords("m1", "bloody hell", NOBODY);
    expect(c.status).toBe("noted");
    expect(c.notify).toEqual([]);
    expect(queueFor([c], us)).toEqual([]);
    expect(queueFor([c], organiser)).toEqual([]);
  });

  it("queues a review for a person, routed by the oversight setting", () => {
    expect(fromWords("m1", "you are pathetic", NOBODY)).toMatchObject({ status: "open", notify: ["platform"] });
    expect(fromWords("m1", "you are pathetic", CHAPERONED)).toMatchObject({ status: "open", notify: ["organiser"] });
  });

  it("holds a threat and says somebody needs checking on", () => {
    const c = fromWords("m1", "kill yourself", NOBODY);
    expect(c).toMatchObject({ status: "open", tier: "hold", held: true });
    expect(needsCheckIn(c)).toBe(true);
    expect(needsCheckIn(fromWords("m2", "you are pathetic", NOBODY))).toBe(false);
  });

  it("never flags the scheming", () => {
    expect(screenMessage("We're voting Dave out tonight. Don't trust her.", NOBODY)).toBeNull();
  });
});

describe("reports", () => {
  it("opens a case on a clean message, because a person took the trouble", () => {
    const c = reported("m1", "he's a joke and everyone knows it", NOBODY);
    expect(c).toMatchObject({ status: "open", tier: "review", sources: ["player-report"], notify: ["platform"] });
    expect(c.reports).toEqual([{ by: "cal", at: LATER }]);
  });

  it("joins an existing case rather than making a second, and counts each reporter once", () => {
    let c = reported("m1", "he's a joke", NOBODY, "cal");
    c = reported("m1", "he's a joke", NOBODY, "dee", c);
    c = reported("m1", "he's a joke", NOBODY, "dee", c);
    expect(c.reports.map((r) => r.by)).toEqual(["cal", "dee"]);
    expect(c.id).toBe("msg-m1");
  });

  it("brings a quiet note into the queue", () => {
    const note = fromWords("m1", "bloody useless effort", NOBODY);
    const c = reported("m1", "bloody useless effort", NOBODY, "cal", note);
    expect(c.status).toBe("open");
    expect(c.sources).toEqual(["word-list", "player-report"]);
    expect(queueFor([c], us)).toHaveLength(1);
  });

  it("opens a closed case again: the outcome stood until somebody else thought otherwise", () => {
    const first = reported("m1", "he's a joke", NOBODY);
    const closed = closeCase(first, "no-action", us, LATER).case as ChatCase;
    const again = reported("m1", "he's a joke", NOBODY, "eli", closed);
    expect(again.status).toBe("open");
    expect(again.outcome).toBeUndefined();
  });

  it("holds a reported message in a junior season until a person has looked", () => {
    expect(reported("m1", "he's a joke", JUNIOR).held).toBe(true);
    expect(reported("m1", "he's a joke", CHAPERONED).held).toBe(false);
  });
});

describe("who sees a case", () => {
  it("shows it only to whoever it was routed to", () => {
    const ours = fromWords("m1", "you are pathetic", NOBODY);
    const theirs = fromWords("m2", "you are pathetic", CHAPERONED);
    expect(mayHandle(ours, us)).toBe(true);
    expect(mayHandle(ours, organiser)).toBe(false);
    // A season the organiser looks after is theirs: we do not read its chats.
    expect(mayHandle(theirs, us)).toBe(false);
    expect(mayHandle(theirs, organiser)).toBe(true);
    expect(mayHandle(theirs, stranger)).toBe(false);
  });

  it("puts a hold in front of us in every season, and in front of an organiser who reads the chats", () => {
    const hold = fromWords("m1", "kys", CHAPERONED);
    expect(mayHandle(hold, us)).toBe(true);
    expect(mayHandle(hold, organiser)).toBe(true);
  });

  it("orders the queue holds first, then oldest first", () => {
    const old = { ...fromWords("m1", "you are pathetic", NOBODY), createdAt: "2027-02-09T00:00:00.000Z" };
    const fresh = fromWords("m2", "you are useless", NOBODY);
    const hold = fromWords("m3", "kill yourself", NOBODY);
    expect(queueFor([fresh, old, hold], us).map((c) => c.messageId)).toEqual(["m3", "m1", "m2"]);
  });

  it("counts notes against a player, which is the pattern a note exists to build", () => {
    const cases = [
      fromWords("m1", "bloody hell", NOBODY),
      fromWords("m2", "crap effort", NOBODY),
      fromWords("m3", "damn it", NOBODY, "cal"),
    ];
    expect(notesAgainst(cases, "ben")).toBe(2);
    expect(notesAgainst(cases, "cal")).toBe(1);
  });
});

describe("the four buttons", () => {
  const review = () => fromWords("m1", "you are pathetic", CHAPERONED);

  it("warns privately and leaves the message where it is", () => {
    const d = closeCase(review(), "warned", organiser, LATER);
    expect(d.ok).toBe(true);
    expect(d.effects).toEqual({
      removeMessage: false,
      releaseMessage: false,
      tellAuthor: { roomKind: "organiser-player", text: AUTHOR_NOTES.warned },
      evacuate: false,
    });
    expect(d.case).toMatchObject({ status: "closed", outcome: "warned", closedBy: "org", toldVia: "organiser-player" });
  });

  it("removes the message and tells the player who wrote it", () => {
    const d = closeCase(review(), "removed", organiser, LATER);
    expect(d.effects?.removeMessage).toBe(true);
    expect(d.effects?.tellAuthor?.text).toBe(AUTHOR_NOTES.removed);
  });

  it("evacuates: the player goes and the message comes down", () => {
    const d = closeCase(review(), "evacuated", organiser, LATER);
    expect(d.effects).toMatchObject({ evacuate: true, removeMessage: true });
  });

  it("sends a held message after all when there was nothing wrong with it", () => {
    const hold = fromWords("m1", "kys", NOBODY);
    const d = closeCase(hold, "no-action", us, LATER);
    expect(d.effects).toMatchObject({ releaseMessage: true, removeMessage: false, tellAuthor: null });
    expect(d.case?.held).toBe(false);
    // On a message that was never held there is nothing to release.
    expect(closeCase(review(), "no-action", organiser, LATER).effects?.releaseMessage).toBe(false);
  });

  it("has us speak through a support room, never the organiser's", () => {
    const d = closeCase(fromWords("m1", "you are pathetic", NOBODY), "warned", us, LATER);
    expect(d.effects?.tellAuthor?.roomKind).toBe("support");
    expect(supportPlayerIds([d.case as ChatCase])).toEqual(["ben"]);
    expect(supportPlayerIds([closeCase(review(), "warned", organiser, LATER).case as ChatCase])).toEqual([]);
  });

  it("refuses anybody it was not routed to, and a case already dealt with", () => {
    expect(closeCase(review(), "warned", us, LATER)).toMatchObject({ ok: false, refusal: "not-yours" });
    expect(closeCase(review(), "warned", stranger, LATER)).toMatchObject({ ok: false, refusal: "not-yours" });
    const closed = closeCase(review(), "warned", organiser, LATER).case as ChatCase;
    expect(closeCase(closed, "removed", organiser, LATER)).toMatchObject({ ok: false, refusal: "already-closed" });
  });

  it("never names who reported it in the words the player gets", () => {
    for (const text of Object.values(AUTHOR_NOTES)) {
      expect(text).not.toMatch(/report/i);
      expect(text).not.toMatch(/host/i);
    }
  });
});
