import type { TreasureReveal } from "@/lib/firebase/treasure-server";
import { TreasureGrid } from "./TreasureGrid";

/** Buried Treasure once it's over: who won, and both maps with the bags nobody found. */
export function TreasureResult({ result }: { result: TreasureReveal }) {
  const { won, sides } = result;
  return (
    <div className="space-y-5">
      {won !== undefined ? (
        <div className={`rounded-2xl border p-5 text-center ${won === "them" ? "border-fire/50 bg-fire/10" : "border-gold/50 bg-gold/10"}`}>
          <p className="font-display text-3xl text-sand">
            {won === "us" ? "Your tribe wins!" : won === "them" ? "They got you" : "Dead level"}
          </p>
        </div>
      ) : null}
      {sides.map((s) => (
        <section key={s.name}>
          <h2 className="mb-2 text-xl text-sand">
            {s.name}
            {s.mine && sides.length > 1 ? " (you)" : ""} <span className="font-bold text-gold">💰 {s.found}</span>{" "}
            <span className="text-base text-mute">of {s.map.bags.length}</span>
          </h2>
          <TreasureGrid map={s.map} dug={s.dug} showBags />
        </section>
      ))}
    </div>
  );
}
