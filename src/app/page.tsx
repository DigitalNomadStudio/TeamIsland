import { getChallenge } from "@/modules/challenge-engine";
import { HOSTS } from "@/modules/host";
import { IslandLook } from "@/components/look/IslandLook";
import { IslandScene } from "@/components/look/IslandScene";
import { SunsetHero } from "@/components/look/SunsetHero";
import { WhatNext } from "@/components/look/WhatNext";
import { ISLAND } from "@/components/look/islandShape";

/** One to play on the phone, one that sends you outside, one the group judges. */
const SAMPLES = ["A42", "A37", "A71"];

/**
 * The front page, and the only one anybody needs before they have an invite:
 * the sunset, the ten stops, and what to do next. Setting up is its own page.
 */
export default function Home() {
  return (
    <main>
      <IslandLook
        hero={<SunsetHero />}
        island={{ layout: { width: ISLAND.width, height: ISLAND.height, spots: ISLAND.spots }, scene: <IslandScene layout={ISLAND} /> }}
        hosts={HOSTS.filter((h) => h.available)}
        samples={SAMPLES.flatMap((id) => getChallenge(id)?.name ?? [])}
      />
      {/* The end of the trail is one more place for the scroll to come to rest. */}
      <div className="look-stop">
        <WhatNext />
        <footer className="border-t border-edge px-4 py-6 text-sm text-mute lg:px-8">
          <div className="mx-auto max-w-4xl">TeamIsland · Digital Nomad Studio</div>
        </footer>
      </div>
    </main>
  );
}
