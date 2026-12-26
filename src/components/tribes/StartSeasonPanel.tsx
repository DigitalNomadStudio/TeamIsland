"use client";

/**
 * The organiser's button that opens the island. Shown in the departure lounge
 * and on the roster to whoever runs the season, while it is still inviting.
 *
 * Starting it splits the paid players into tribes the way setup said. Anybody
 * who has not paid stays in the lounge and can be brought in later, up to the
 * first council.
 */
import { useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import { startCheck, type Player, type Season, type TribeSplitMode } from "@/modules/game-core";
import { startTheSeason } from "@/app/season/[id]/tribes/actions";

const WHAT_HAPPENS: Record<TribeSplitMode, string> = {
  "shell-dig":
    "Everybody digs on the beach for the shell with their bandana in it. The tribes show once everybody has found theirs, or after a day.",
  "by-challenge":
    "A quick first challenge decides the two captains. Once you name them, they pick their teams one player at a time, live on every phone.",
  convener: "You put the teams together yourself, and everybody sees them at the same moment.",
  random: "The tribes are drawn the moment you start, and everybody sees theirs straight away.",
  "ai-balanced": "The tribes are balanced the moment you start, and everybody sees theirs straight away.",
};

export function StartSeasonPanel({ season, players, user }: { season: Season; players: Player[]; user: User }) {
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (season.status !== "inviting" && season.status !== "draft") {
    return (
      <p className="text-sm">
        <Link href={`/season/${season.id}/tribes`} className="text-gold underline hover:text-sand">
          The season has started. Go to the tribes
        </Link>
      </p>
    );
  }

  const check = startCheck(season, players);
  const start = async () => {
    setProblem(null);
    setStarting(true);
    try {
      const answer = await startTheSeason(await user.getIdToken(), season.id);
      if (!answer.ok) setProblem(answer.message);
    } catch {
      setProblem("That did not go through. Try again in a moment.");
    } finally {
      setStarting(false);
    }
  };

  return (
    <div>
      <p className="max-w-prose text-sm text-mute">{WHAT_HAPPENS[season.setup.tribeSplit]}</p>
      {check.ok && check.unpaid > 0 && (
        <p className="mt-2 max-w-prose text-sm text-sand">
          {check.unpaid === 1 ? "One person has" : `${check.unpaid} people have`} not paid. They stay in the
          lounge and miss the split, and you can bring them onto the island after it, up to the first council.
        </p>
      )}
      {!check.ok && <p className="mt-2 max-w-prose text-sm text-sand">{check.message}</p>}
      <button
        type="button"
        disabled={!check.ok || starting}
        onClick={() => void start()}
        className="mt-4 rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition hover:bg-gold disabled:cursor-not-allowed disabled:opacity-50"
      >
        {starting ? "Starting…" : "Start the season"}
      </button>
      <p className="mt-2 text-xs text-sand-2">This cannot be undone: once the tribes are split, the season is under way.</p>
      {problem && (
        <p role="alert" className="mt-2 text-sm text-fire">
          {problem}
        </p>
      )}
    </div>
  );
}
