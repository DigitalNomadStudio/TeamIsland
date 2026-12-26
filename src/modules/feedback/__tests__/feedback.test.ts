import { describe, expect, it } from "vitest";
import { checkDraft, noteAsText, readPath, sortNotes, type FeedbackNote } from "..";

const note = (over: Partial<FeedbackNote>): FeedbackNote => ({
  id: "n1", authorId: "u1", authorName: "Sam", text: "Bigger button", kind: "change", path: "/season/s1/council",
  page: "Tribal council", status: "open", createdAt: "2026-12-27T01:00:00.000Z", updatedAt: "2026-12-27T01:00:00.000Z", ...over,
});

describe("which page a note is about", () => {
  it("names a season's screens, and finds the season and the challenge", () => {
    expect(readPath("/season/s1")).toEqual({ page: "Camp", seasonId: "s1" });
    expect(readPath("/season/s1/council")).toEqual({ page: "Tribal council", seasonId: "s1" });
    expect(readPath("/season/s1/challenges/p3-0?x=1")).toEqual({ page: "A challenge", seasonId: "s1", instanceId: "p3-0" });
    expect(readPath("/season/s1/chats/host")).toEqual({ page: "A chat", seasonId: "s1" });
  });

  it("names the other pages", () => {
    expect(readPath("/")).toEqual({ page: "Front page" });
    expect(readPath("/try/A107")).toEqual({ page: "Try it", challengeId: "A107" });
    expect(readPath("/something-new")).toEqual({ page: "something-new" });
  });
});

describe("a draft", () => {
  it("needs words, a kind and a page", () => {
    expect(checkDraft({ text: "  ", kind: "idea", path: "/" }).ok).toBe(false);
    expect(checkDraft({ text: "Hi", kind: "toString", path: "/" }).ok).toBe(false);
    expect(checkDraft({ text: "Hi", kind: "idea", path: "elsewhere" }).ok).toBe(false);
    expect(checkDraft({ text: "x".repeat(4001), kind: "idea", path: "/" }).ok).toBe(false);
    expect(checkDraft(null).ok).toBe(false);
  });

  it("keeps only what it should", () => {
    expect(checkDraft({ text: " Hi ", kind: "idea", path: "/try", moment: "", status: "done", screen: "390 x 844" })).toEqual({
      ok: true, draft: { text: "Hi", kind: "idea", path: "/try", screen: "390 x 844" },
    });
  });
});

it("puts what is still to do first, then the newest", () => {
  const list = [
    note({ id: "done", status: "done", createdAt: "2026-12-29T00:00:00.000Z" }),
    note({ id: "old" }),
    note({ id: "talk", status: "discuss" }),
    note({ id: "new", createdAt: "2026-12-28T00:00:00.000Z" }),
  ];
  expect(sortNotes(list).map((n) => n.id)).toEqual(["new", "old", "talk", "done"]);
});

it("reads as text with the page, the challenge and the moment", () => {
  const text = noteAsText(note({ page: "A challenge", challenge: { id: "A107", name: "Buried Treasure" }, moment: "Week 1" }));
  expect(text).toContain("Page: A challenge, Buried Treasure (A107), /season/s1/council");
  expect(text).toContain("At the time: Week 1");
  expect(text).toContain("Note: Bigger button");
});
