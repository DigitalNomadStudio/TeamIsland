import { getChallenge } from "@/modules/challenge-engine";
import { HOSTS } from "@/modules/host";
import { IslandLook } from "@/components/look/IslandLook";
import { IslandScene } from "@/components/look/IslandScene";
import { SunsetHero } from "@/components/look/SunsetHero";
import { WhatNext } from "@/components/look/WhatNext";
import { TALL, WIDE, type IslandLayout } from "@/components/look/islandShape";

/** One to play on the phone, one that sends you outside, one the group judges. */
const SAMPLES = ["A42", "A37", "A71"];

const backdrop = (layout: IslandLayout) => ({
  layout: { id: layout.id, width: layout.width, height: layout.height, spots: layout.spots },
  scene: <IslandScene layout={layout} />,
});

/**
 * The front page, and the only one anybody needs before they have an invite:
 * the sunset, the ten stops, and what to do next. Setting up is its own page.
 */
export default function Home() {
  return (
    <main>
      <IslandLook
        hero={<SunsetHero />}
        tall={backdrop(TALL)}
        wide={backdrop(WIDE)}
        hosts={HOSTS.filter((h) => h.available)}
        samples={SAMPLES.flatMap((id) => getChallenge(id)?.name ?? [])}
      />
      <WhatNext />
      <footer className="border-t border-edge px-4 py-6 text-sm text-mute lg:px-8">
        <div className="mx-auto max-w-4xl">TeamIsland · Digital Nomad Studio</div>
      </footer>
    </main>
  );
}
