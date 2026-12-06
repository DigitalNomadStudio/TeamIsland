import type { Metadata } from "next";
import Link from "next/link";
import { SetupWizard } from "@/components/setup/SetupWizard";

export const metadata: Metadata = {
  title: "Set up a season · TeamIsland",
  description: "Pick the format, the island and the host. See the whole season before you commit.",
};

export default function SetupPage() {
  return (
    <main>
      <nav className="border-b border-edge px-4 py-3 lg:px-8">
        <Link href="/" className="font-display text-xl text-sand hover:text-gold">
          TeamIsland
        </Link>
      </nav>
      <SetupWizard />
    </main>
  );
}
