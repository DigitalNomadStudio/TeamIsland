import { describe, expect, it } from "vitest";
import {
  reportMessage,
  routeFlag,
  screen,
  screenMessage,
  type ScreeningContext,
} from "../screening";

const chaperoned: ScreeningContext = { oversight: "organiser", junior: false };
const unchaperoned: ScreeningContext = { oversight: "nobody", junior: false };
const juniorSeason: ScreeningContext = { oversight: "organiser", junior: true };

describe("the scheming is the product", () => {
  it("never flags the social game, which is the whole point of the chats", () => {
    const strategy = [
      "We are voting Dave out tonight, stick with me",
      "Do not trust her, she went with the others last week",
      "Three of us and we control the vote after the merge",
      "I have got an idol, keep it quiet",
      "Dave is the biggest threat left, he has to go",
    ];
    for (const line of strategy) {
      expect(screen(line), line).toBeNull();
    }
  });

  it("flags the person rather than the play", () => {
    expect(screen("Dave you are pathetic")).toBe("review");
    expect(screen("nobody likes you mate")).toBe("review");
  });
});

describe("screen", () => {
  it("passes an ordinary message", () => {
    expect(screen("Challenge done, photo is in")).toBeNull();
  });

  it("notes mild swearing without making a case of it", () => {
    expect(screen("that challenge was bloody hard")).toBe("note");
  });

  it("holds a threat", () => {
    expect(screen("go kill yourself")).toBe("hold");
  });

  it("takes the worst tier when a message trips more than one list", () => {
    expect(screen("you are pathetic, bloody kys")).toBe("hold");
  });

  it("takes a custom list, so the serious terms can load as data", () => {
    const lists = { note: [], review: [], hold: [/\bbanned phrase\b/i] };
    expect(screen("a banned phrase", lists)).toBe("hold");
    expect(screen("that challenge was bloody hard", lists)).toBeNull();
  });
});

describe("routeFlag", () => {
  it("alerts nobody on a note, which is what makes the tier worth having", () => {
    const out = routeFlag("note", "word-list", chaperoned);
    expect(out.notify).toEqual([]);
    expect(out.holdMessage).toBe(false);
    expect(out.logged).toBe(true);
  });

  it("sends a review to the organiser when they already read the chats", () => {
    expect(routeFlag("review", "word-list", chaperoned).notify).toEqual(["organiser"]);
  });

  it("sends a review to us when nobody who runs the season may look", () => {
    const out = routeFlag("review", "word-list", unchaperoned);
    expect(out.notify).toEqual(["platform"]);
    expect(out.reason).toContain("nobody who runs this season is allowed to read");
  });

  it("always reaches us on a hold, and holds the message", () => {
    for (const context of [chaperoned, unchaperoned, juniorSeason]) {
      const out = routeFlag("hold", "word-list", context);
      expect(out.notify).toContain("platform");
      expect(out.holdMessage).toBe(true);
    }
  });

  it("tells the organiser too on a hold in a season they oversee", () => {
    expect(routeFlag("hold", "word-list", chaperoned).notify).toEqual(["platform", "organiser"]);
  });

  it("pre-moderates a junior season rather than flagging after the fact", () => {
    expect(routeFlag("review", "word-list", juniorSeason).holdMessage).toBe(true);
    expect(routeFlag("review", "word-list", chaperoned).holdMessage).toBe(false);
  });

  it("never lets a player's report settle as a note", () => {
    const out = routeFlag("note", "player-report", chaperoned);
    expect(out.tier).toBe("review");
    expect(out.notify).not.toEqual([]);
  });
});

describe("the two channels", () => {
  it("screenMessage says nothing about a clean message", () => {
    expect(screenMessage("Photo is in, deadline beaten", unchaperoned)).toBeNull();
  });

  it("screenMessage routes a flagged one", () => {
    expect(screenMessage("you are useless", unchaperoned)?.notify).toEqual(["platform"]);
  });

  it("a report always reaches a person, even with no bad word in it", () => {
    // The abuse that matters most in this game trips no list at all.
    const out = reportMessage("he is a joke and everyone knows it", chaperoned);
    expect(out.source).toBe("player-report");
    expect(out.notify).toEqual(["organiser"]);
  });

  it("a report of a threat is still held", () => {
    expect(reportMessage("kys", unchaperoned).holdMessage).toBe(true);
  });
});
