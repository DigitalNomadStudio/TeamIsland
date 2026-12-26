import type { Metadata } from "next";
import Link from "next/link";
import { FeedbackList } from "@/components/feedback/FeedbackList";

/** For whoever is testing the game, not for players. */
export const metadata: Metadata = {
  title: "Feedback for Claude · TeamIsland",
  robots: { index: false, follow: false },
};

export default function FeedbackPage() {
  return (
    <main>
      <nav className="border-b border-edge px-4 py-3 lg:px-8">
        <Link href="/" className="font-display text-xl text-sand hover:text-gold">
          TeamIsland
        </Link>
      </nav>
      <FeedbackList />
    </main>
  );
}
