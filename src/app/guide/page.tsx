import type { Metadata } from "next";
import Link from "next/link";
import { onboardingScript } from "@/modules/guide";
import { HOSTS } from "@/modules/host";
import { GuideWalkthrough } from "@/components/guide/GuideWalkthrough";

export const metadata: Metadata = {
  title: "How the island works · TeamIsland",
  description: "Finn explains the game in a minute or two.",
};

/**
 * Finn for anybody, before they have a season: the standard game, and both
 * hosts at the hand-over because nobody has picked one yet.
 */
export default function GuidePage() {
  return (
    <main>
      <nav className="border-b border-edge px-4 py-3 lg:px-8">
        <Link href="/" className="font-display text-xl text-sand hover:text-gold">
          TeamIsland
        </Link>
      </nav>
      <GuideWalkthrough
        beats={onboardingScript({}, null)}
        hosts={HOSTS}
        done={{ href: "/", label: "Back to the start" }}
      />
    </main>
  );
}
