"use client";

/**
 * Finn for one season: the words fitted to its format, and the hand-over to the
 * host its organiser picked. A new player lands here straight after taking a
 * spot, and can come back from the lounge any time.
 *
 * With no database, or a season this person cannot read, Finn still runs: the
 * standard season, and both hosts at the hand-over. The rules are the same
 * game either way.
 */
import { useEffect, useState } from "react";
import type { Season } from "@/modules/game-core";
import { guideSeasonFrom, onboardingScript } from "@/modules/guide";
import { HOSTS, getHost } from "@/modules/host";
import { firebaseConfigured } from "@/lib/firebase/client";
import { watchSeason } from "@/lib/firebase/seasons";
import { GuideWalkthrough } from "./GuideWalkthrough";

export function SeasonGuideScreen({ seasonId }: { seasonId: string }) {
  const configured = firebaseConfigured();
  const [season, setSeason] = useState<Season | null>(null);
  const [refused, setRefused] = useState(false);

  useEffect(() => watchSeason(seasonId, setSeason, () => setRefused(true)), [seasonId]);

  const done = { href: `/season/${seasonId}/departure-lounge`, label: "Into the departure lounge" };

  if (configured && !season && !refused) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <h1 className="text-4xl text-sand sm:text-5xl">One moment</h1>
      </div>
    );
  }

  if (!season) {
    return <GuideWalkthrough beats={onboardingScript({}, null)} hosts={HOSTS} done={done} />;
  }

  const host = getHost(season.setup.hostId);
  return (
    <GuideWalkthrough
      beats={onboardingScript(guideSeasonFrom(season.setup), { id: host.id, name: host.name })}
      hosts={[host]}
      done={done}
    />
  );
}
