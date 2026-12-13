import type { Metadata } from "next";
import Link from "next/link";
import { CouncilPlay } from "@/components/council/CouncilPlay";

export const metadata: Metadata = {
  title: "Tribal council · TeamIsland",
};

/**
 * A tribal council you can run on one phone. The other players' votes are
 * stood in for, the same way the challenge screens stand in for rivals; every
 * rule underneath is the voting module's.
 */
export default function CouncilPage() {
  return (
    <main>
      <nav className="flex items-center justify-between border-b border-edge px-4 py-3">
        <Link href="/" className="font-display text-lg text-sand hover:text-gold">
          TeamIsland
        </Link>
        <span className="text-xs tracking-[0.18em] text-mute uppercase">Council demo</span>
      </nav>
      <CouncilPlay />
    </main>
  );
}
