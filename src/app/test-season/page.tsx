import type { Metadata } from "next";
import Link from "next/link";
import { StartTestSeason } from "@/components/test-season/StartTestSeason";

/** Not linked from anywhere: it is for trying the game out, not for players. */
export const metadata: Metadata = {
  title: "Test season · TeamIsland",
  robots: { index: false, follow: false },
};

export default function TestSeasonPage() {
  return (
    <main>
      <nav className="border-b border-edge px-4 py-3 lg:px-8">
        <Link href="/" className="font-display text-xl text-sand hover:text-gold">
          TeamIsland
        </Link>
      </nav>
      <StartTestSeason />
    </main>
  );
}
