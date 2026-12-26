import type { Metadata } from "next";
import Link from "next/link";
import { CATALOGUE } from "@/modules/challenge-engine";

export const metadata: Metadata = {
  title: "The challenges · TeamIsland",
};

/**
 * Surfaces that exist. One component per `ChallengeFormat` is the bulk of the
 * client work in the module, so the list grows a challenge at a time and this
 * page is honest about which ones you can actually play.
 */
const PLAYABLE = new Set([
  "A01", "A02", "A09", "A15", "A37", "A42", "A59", "A63", "A64", "A71", "A81", "A84", "A86", "A103", "A104", "A105", "A106", "A107", "A108", "A111", "A112", "A113",
]);

const MODE_WORDS: Record<string, string> = {
  fastest: "Quickest wins",
  highest: "Highest wins",
  longest: "Longest wins",
  mostCorrect: "Most right, then quickest",
  fewest: "Fewest hints, then quickest",
  closest: "Closest to a hidden number",
  checklist: "The brief met, then quickest",
  progress: "How far you got",
  peerVote: "Ranked by the other players",
};

export default function PlayPage() {
  return (
    <main>
      <nav className="border-b border-edge px-4 py-3 lg:px-8">
        <Link href="/" className="font-display text-xl text-sand hover:text-gold">
          TeamIsland
        </Link>
      </nav>

      <div className="mx-auto w-full max-w-md px-4 py-8">
        <h1 className="text-4xl text-sand">The challenges</h1>
        <p className="mt-3 text-txt">
          {CATALOGUE.length} written so far. Nothing here needs equipment, and only two of them need a
          camera.
        </p>
        <p className="mt-2 text-sm text-mute">
          {PLAYABLE.size} have their play screen built. Tap one to see what a player does.
        </p>

        <ul className="mt-8 space-y-3">
          {CATALOGUE.map((c) => {
            const playable = PLAYABLE.has(c.id);
            const body = (
              <>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-2xl text-sand">{c.name}</h2>
                  <span className="mt-1 shrink-0 text-xs text-mute">
                    {c.minutes.typical} min
                  </span>
                </div>
                <p className="mt-2 text-sm leading-snug text-txt">{c.copy.brief}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-[0.65rem] tracking-wider uppercase">
                  <span className="rounded-full border border-edge px-2 py-1 text-mute">
                    {c.opensSeason ? "Sorts the tribes" : (MODE_WORDS[c.scoring] ?? c.scoring)}
                  </span>
                  {c.media !== "none" ? (
                    <span className="rounded-full border border-gold/40 px-2 py-1 text-gold">
                      camera
                    </span>
                  ) : null}
                  {c.normalise === "personal-best" ? (
                    <span className="rounded-full border border-leaf/50 px-2 py-1 text-leaf">
                      scored on improvement
                    </span>
                  ) : null}
                  {c.seasonAware ? (
                    <span className="rounded-full border border-edge px-2 py-1 text-mute">
                      better later in the season
                    </span>
                  ) : null}
                </div>
                <p className="mt-3 text-sm font-semibold text-fire">
                  {playable ? "Play it →" : "Screen not built yet"}
                </p>
              </>
            );

            return (
              <li key={c.id}>
                {playable ? (
                  <Link
                    href={`/play/${c.id}`}
                    className="block rounded-2xl border border-edge bg-night-2 p-5 transition hover:border-gold"
                  >
                    {body}
                  </Link>
                ) : (
                  <div className="block rounded-2xl border border-edge/60 bg-night-2/50 p-5 opacity-70">
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
