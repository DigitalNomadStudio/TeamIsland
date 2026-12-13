import { describe, expect, it } from "vitest";
import { checkHostLine } from "@/modules/host";
import { ROOM_KIND_IDS } from "@/modules/messaging";
import {
  CHAT_ALERT_GAP_MS,
  CHAT_WATCHING_MS,
  ROOM_ALERT_NAMES,
  chatAlert,
  chatAlertDue,
  type ChatAlertMember,
} from "../chat-alerts";

const NOW = Date.parse("2027-02-10T20:00:00.000Z");
const MIN = 60_000;

const member = (partial: Partial<ChatAlertMember> = {}): ChatAlertMember => ({
  playerId: "cal",
  kind: "tribe",
  access: "write",
  ...partial,
});

const due = (m: ChatAlertMember, nowMs = NOW, authorId = "ben") => chatAlertDue({ nowMs, authorId, member: m });

describe("when a chat message buzzes a phone", () => {
  it("buzzes somebody who has never opened the room", () => {
    expect(due(member())).toBe(true);
  });

  it("never buzzes the person who wrote it", () => {
    expect(due(member({ playerId: "ben" }))).toBe(false);
  });

  it("stays quiet while they have the room open", () => {
    expect(due(member({ seenAtMs: NOW - MIN }))).toBe(false);
    expect(due(member({ seenAtMs: NOW - CHAT_WATCHING_MS - 1 }))).toBe(true);
  });

  it("buzzes once per room until they come back to look", () => {
    const after = member({ seenAtMs: NOW - 3 * 60 * MIN, alertedAtMs: NOW - 2 * 60 * MIN });
    expect(due(after)).toBe(false);
    expect(due(after, NOW + 10 * 60 * MIN)).toBe(false);
  });

  it("buzzes again once they have looked, but not within half an hour of the last one", () => {
    const looked = member({ alertedAtMs: NOW - 20 * MIN, seenAtMs: NOW - 10 * MIN });
    expect(due(looked)).toBe(false);
    expect(due(looked, NOW - 20 * MIN + CHAT_ALERT_GAP_MS)).toBe(true);
  });

  it("walks a scramble night: two hundred messages, two buzzes", () => {
    let m = member();
    let buzzes = 0;
    for (let i = 0; i < 200; i++) {
      const t = NOW + i * 30_000; // one every 30 seconds for 100 minutes
      if (due(m, t)) {
        buzzes += 1;
        m = { ...m, alertedAtMs: t };
      }
      // They open the chat once, 40 minutes in, and close it again.
      if (i === 80) m = { ...m, seenAtMs: t };
    }
    expect(buzzes).toBe(2);
  });

  it("only buzzes for rooms that are for them", () => {
    // A chaperoned organiser reads the tribe chats; that is oversight, not a conversation.
    expect(due(member({ access: "read", kind: "tribe" }))).toBe(false);
    // A closed room: nobody is adding to it.
    expect(due(member({ access: "read", kind: "private" }))).toBe(false);
    // The host's rooms nobody writes in are still addressed to them.
    expect(due(member({ access: "read", kind: "host-channel" }))).toBe(true);
    expect(due(member({ access: "read", kind: "host-direct" }))).toBe(true);
    expect(due(member({ access: "none" }))).toBe(false);
  });
});

describe("what a chat alert says", () => {
  it("names the room, never the words or who wrote them", () => {
    const a = chatAlert({ seasonId: "s1", seasonName: "Winter squad", roomId: "s1:alliance:x", kind: "alliance" });
    expect(a).toEqual({
      key: "chat-s1:alliance:x",
      title: "Winter squad",
      body: "New messages in an alliance group.",
      url: "/season/s1/chats/s1%3Aalliance%3Ax",
    });
  });

  it("has words for every kind of room, and none that break the language rules", () => {
    for (const kind of ROOM_KIND_IDS) {
      const a = chatAlert({ seasonId: "s1", seasonName: "", roomId: `s1:${kind}`, kind });
      expect(ROOM_ALERT_NAMES[kind]).toBeTruthy();
      expect(a.title).toBe("TeamIsland");
      expect(a.body).toMatch(/^[A-Z]/);
      expect(checkHostLine(a.body).ok).toBe(true);
    }
  });

  it("uses one key per room, so a second buzz replaces the first on the phone", () => {
    const one = chatAlert({ seasonId: "s1", seasonName: "", roomId: "s1:tribe:t1", kind: "tribe" });
    const two = chatAlert({ seasonId: "s1", seasonName: "", roomId: "s1:tribe:t1", kind: "tribe" });
    expect(one.key).toBe(two.key);
  });
});
