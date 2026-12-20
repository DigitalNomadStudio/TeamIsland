import { describe, expect, it } from "vitest";
import { checkHostLine, HOSTS } from "@/modules/host";
import { dueNotices, DEADLINE_WARNING_MS, READING_WARNING_MS, STALE_AFTER_MS } from "../notices";
import type { NoticeInput } from "../types";

const OPENS = "2027-02-03T09:00:00.000Z";
const DEADLINE = "2027-02-06T09:00:00.000Z";
const COUNCIL = "2027-02-08T09:00:00.000Z";
const ms = (iso: string) => Date.parse(iso);

function input(nowMs: number, extra: Partial<NoticeInput> = {}): NoticeInput {
  return {
    seasonId: "s1",
    seasonName: "Friday Island",
    hostId: "vela",
    plan: {
      periods: [
        {
          index: 3,
          label: "Week 3",
          notes: [],
          playersRemaining: 10,
          challenges: [
            { kind: "immunity", opensAt: OPENS, deadlineAt: DEADLINE, awardsImmunity: true },
            { kind: "exile", opensAt: OPENS, deadlineAt: DEADLINE, awardsImmunity: false },
          ],
        },
      ],
    },
    players: [
      { id: "ana", status: "in" },
      { id: "ben", status: "in" },
      { id: "cat", status: "exile" },
      { id: "dan", status: "jury" },
      { id: "eve", status: "evacuated" },
    ],
    councils: [],
    nowMs,
    ...extra,
  };
}

describe("challenge drops", () => {
  it("goes to everybody playing, Exile Island included, and keeps an Exile-only one to Exile Island", () => {
    const notices = dueNotices(input(ms(OPENS) + 60_000));
    const immunity = notices.find((n) => n.key === "drop-p3-c0");
    const exile = notices.find((n) => n.key === "drop-p3-c1");
    expect(immunity?.toIds).toEqual(["ana", "ben", "cat"]);
    expect(exile?.toIds).toEqual(["cat"]);
    expect(immunity?.title).toBe("Friday Island");
  });

  it("is not sent before it opens, nor once it has gone stale", () => {
    expect(dueNotices(input(ms(OPENS) - 1))).toHaveLength(0);
    expect(dueNotices(input(ms(OPENS) + STALE_AFTER_MS))).toHaveLength(0);
  });

  it("gives the same notices for the same moment, so asking twice changes nothing", () => {
    const at = ms(OPENS) + 5_000;
    expect(dueNotices(input(at))).toEqual(dueNotices(input(at)));
  });
});

describe("deadline warnings", () => {
  const warnAt = ms(DEADLINE) - DEADLINE_WARNING_MS + 1_000;

  it("is never sent when nobody can say whose proof is in", () => {
    expect(dueNotices(input(warnAt)).some((n) => n.kind === "deadline-warning")).toBe(false);
  });

  it("goes only to those without an entry when entries are known", () => {
    const n = dueNotices(input(warnAt, { submitted: { "p3-c0": ["ana"], "p3-c1": [] } }));
    expect(n.find((x) => x.key === "deadline-p3-c0")?.toIds).toEqual(["ben", "cat"]);
    expect(n.find((x) => x.key === "deadline-p3-c1")?.toIds).toEqual(["cat"]);
  });

  it("skips anybody who already has an entry in, and sends nothing when they all do", () => {
    const n = dueNotices(input(warnAt, { submitted: { "p3-c0": ["ana", "ben", "cat"] } }));
    expect(n.some((x) => x.key === "deadline-p3-c0")).toBe(false);
  });
});

describe("captions shutting", () => {
  const SHUT = "2027-02-04T21:00:00.000Z";
  const captions = [{ instanceId: "p3-0", shutAt: SHUT, writerIds: ["ana", "cat"] }];
  const shutNotices = (at: number, list = captions) =>
    dueNotices(input(at, { captions: list })).filter((n) => n.kind === "captions-shut");

  it("calls back only those who still have a ranking to do, and takes them to it", () => {
    const [notice, ...more] = shutNotices(ms(SHUT) + 60_000);
    expect(more).toHaveLength(0);
    expect(notice).toMatchObject({ key: "captions-p3-0", toIds: ["ana", "cat"], url: "/season/s1/challenges/p3-0" });
    expect(checkHostLine(notice.body)).toMatchObject({ ok: true });
  });

  it("waits until they shut, goes stale like the rest, and says nothing to nobody", () => {
    expect(shutNotices(ms(SHUT) - 1)).toHaveLength(0);
    expect(shutNotices(ms(SHUT) + STALE_AFTER_MS)).toHaveLength(0);
    expect(shutNotices(ms(SHUT) + 60_000, [{ ...captions[0], writerIds: [] }])).toHaveLength(0);
  });
});

describe("council", () => {
  const CLOSES = "2027-02-08T09:15:00.000Z";
  const council = { id: "p3", period: 3, round: 0, openedAt: COUNCIL, closesAt: CLOSES, voterIds: ["ana", "ben"] };
  const fiveOut = ms(CLOSES) - READING_WARNING_MS;

  it("tells the voters council is open, and links to it", () => {
    const n = dueNotices(input(ms(COUNCIL) + 1_000, { councils: [council] }));
    const open = n.find((x) => x.kind === "council-open");
    expect(open?.toIds).toEqual(["ana", "ben"]);
    expect(open?.url).toBe("/season/s1/council");
  });

  it("warns everybody still following five minutes before the reading, never who is going", () => {
    const n = dueNotices(input(fiveOut + 1_000, { councils: [council] }));
    const soon = n.find((x) => x.kind === "reading-soon");
    expect(soon?.toIds).toEqual(["ana", "ben", "cat", "dan"]);
    for (const name of ["ana", "ben", "Ana", "Ben"]) expect(soon?.body).not.toContain(name);
    expect(dueNotices(input(fiveOut - 1_000, { councils: [council] })).some((x) => x.kind === "reading-soon")).toBe(false);
  });

  it("does not warn once voting has closed", () => {
    const n = dueNotices(input(ms(CLOSES) + 1_000, { councils: [council] }));
    expect(n.some((x) => x.kind === "reading-soon")).toBe(false);
  });

  it("is one warning when two tribes close on the same night, though each tribe hears its own council open", () => {
    const two = [
      { ...council, id: "p3-a", voterIds: ["ana"] },
      { ...council, id: "p3-b", voterIds: ["ben"] },
    ];
    const n = dueNotices(input(fiveOut + 1_000, { councils: two }));
    expect(n.filter((x) => x.kind === "reading-soon")).toHaveLength(1);
    expect(n.filter((x) => x.kind === "council-open").map((x) => x.toIds)).toEqual([["ana"], ["ben"]]);
  });

  it("calls a revote for that round's voters, and tells everybody else it is on", () => {
    const opened = "2027-02-08T09:16:00.000Z";
    const revote = { ...council, round: 1, openedAt: opened, closesAt: "2027-02-08T09:21:00.000Z", voterIds: ["ana"] };
    const n = dueNotices(input(ms(opened) + 1_000, { councils: [revote] }));
    expect(n.find((x) => x.key === "revote-p3-r1")?.toIds).toEqual(["ana"]);
    expect(n.find((x) => x.key === "reading-p3-r1")?.toIds).toEqual(["ben", "cat", "dan"]);
  });
});

describe("the words", () => {
  it("speaks in the host's voice and passes the host's guardrails, for both hosts", () => {
    for (const host of HOSTS) {
      const all = [
        ...dueNotices({ ...input(ms(OPENS) + 1_000), hostId: host.id }),
        ...dueNotices({
          ...input(ms(COUNCIL) + 11 * 60_000),
          hostId: host.id,
          councils: [{ id: "p3", period: 3, round: 0, openedAt: COUNCIL, closesAt: "2027-02-08T09:15:00.000Z", voterIds: ["ana"] }],
        }),
      ];
      expect(all.length).toBeGreaterThan(0);
      for (const n of all) {
        expect(n.body.length).toBeGreaterThan(0);
        expect(checkHostLine(n.body).hits).toEqual([]);
        expect(n.body.toLowerCase()).not.toContain("survivor");
      }
    }
  });
});
