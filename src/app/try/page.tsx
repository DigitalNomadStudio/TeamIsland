import type { Metadata } from "next";
import Link from "next/link";
import { TestTen } from "@/components/try/TestTen";

export const metadata: Metadata = {
  title: "Challenges to try · TeamIsland",
  robots: { index: false },
};

export default function TryPage() {
  return (
    <main>
      <nav className="border-b border-edge px-4 py-3 lg:px-8">
        <Link href="/" className="font-display text-xl text-sand hover:text-gold">
          TeamIsland
        </Link>
      </nav>
      <TestTen />
    </main>
  );
}
