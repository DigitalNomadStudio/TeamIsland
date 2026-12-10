import { describe, expect, it } from "vitest";
import { ISLAND_TIME_ZONE } from "@/modules/game-core";
import { formatDeadline } from "@/components/challenge/ChallengeShell";

/**
 * One deadline, one clock.
 *
 * Two reasons this is a rule and not a preference. A player in Perth and a
 * player in Sydney have to read the same closing time or one of them thinks
 * they have three hours the other does not. And the server renders this in
 * Singapore while the phones do not, so an unpinned timezone is a hydration
 * error in production — which is exactly how this was found.
 */
describe("the island's clock", () => {
  it("shows a deadline in the island's time, not the reader's", () => {
    // 09:00 UTC on 8 February 2027 is 8pm the same evening in Sydney.
    expect(formatDeadline("2027-02-08T09:00:00.000Z")).toBe("Monday 8:00 pm");
  });

  it("reads the same whatever timezone the machine running it is in", () => {
    // Pinned, so this holds on a developer's laptop, in Singapore and in CI.
    const sydney = new Date("2027-02-08T09:00:00.000Z").toLocaleString("en-AU", {
      weekday: "long",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: ISLAND_TIME_ZONE,
    });
    expect(formatDeadline("2027-02-08T09:00:00.000Z")).toBe(sydney);
  });

  it("keeps a deadline near midnight on the day the island thinks it is", () => {
    // 14:00 UTC is 1am the next morning in Sydney, and the island says so.
    expect(formatDeadline("2027-02-08T14:00:00.000Z")).toBe("Tuesday 1:00 am");
  });
});
