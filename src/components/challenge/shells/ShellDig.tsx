"use client";

import { useState } from "react";
import { dealBandanas, shellHunt, type BandanaColour } from "@/modules/challenge-engine";
import { ShellHunt } from "./ShellHunt";
import { BothTribes, CountIn } from "./TribesOut";

const ME = "You";
/** With the pretend players every challenge has, enough to make twenty of you. */
const MORE = ["Marcus", "Ana", "Kev", "Lily", "Omar", "Beth", "Sunny", "Callum", "Noor", "Pete", "Gwen", "Ravi"];

/** Shell Dig with nineteen pretend players: the hunt, your bandana, and both tribes at once. */
export function ShellDig({ seed, names, recap }: { seed: string; names: string[]; recap: string }) {
  const [day] = useState(() => {
    const others = [...names, ...MORE];
    return { everyone: [ME, ...others], finds: shellHunt(seed, others), deal: dealBandanas(seed, [ME, ...others]) };
  });
  const { everyone, finds, deal } = day;
  const [stage, setStage] = useState<"dig" | "count" | "tribes">("dig");

  if (stage === "count") return <CountIn onDone={() => setStage("tribes")} />;
  if (stage === "tribes") {
    const inTribe = (colour: BandanaColour) =>
      everyone.filter((n) => deal[n] === colour).map((n) => ({ id: n, name: n, me: n === ME }));
    return (
      <div>
        <BothTribes mine={deal[ME]} tribes={{ red: inTribe("red"), blue: inTribe("blue") }} />
        <div className="mt-5 rounded-2xl border border-edge bg-night-2 p-5">
          <p className="text-[0.7rem] tracking-[0.16em] text-gold uppercase">From the host</p>
          <p className="mt-2 text-lg text-txt">{recap}</p>
        </div>
      </div>
    );
  }
  return (
    <ShellHunt finds={finds} colour={deal[ME]}>
      <button type="button" onClick={() => setStage("count")} className="press mt-3 w-full rounded-full bg-fire py-4 font-semibold text-night">
        Skip to when everybody&apos;s dug
      </button>
    </ShellHunt>
  );
}
