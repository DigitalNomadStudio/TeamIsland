import type { Metadata } from "next";
import Link from "next/link";
import { MySeasonsScreen } from "@/components/account/MySeasonsScreen";

export const metadata: Metadata = {
  title: "My seasons · TeamIsland",
};

export default function MySeasonsPage() {
  return (
    <main>
      <nav className="border-b border-edge px-4 py-3 lg:px-8">
        <Link href="/" className="font-display text-xl text-sand hover:text-gold">
          TeamIsland
        </Link>
      </nav>
      <MySeasonsScreen />
    </main>
  );
}
