import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { RosterScreen } from "@/components/roster/RosterScreen";

export const metadata: Metadata = {
  title: "Who's in · TeamIsland",
};

/** Same reason as the join route: the id is runtime data, so it streams. */
async function Roster({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RosterScreen seasonId={id} />;
}

export default function RosterPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main>
      <nav className="border-b border-edge px-4 py-3 lg:px-8">
        <Link href="/" className="font-display text-xl text-sand hover:text-gold">
          TeamIsland
        </Link>
      </nav>
      <Suspense
        fallback={
          <div className="mx-auto max-w-3xl px-4 py-8 lg:px-8">
            <h1 className="text-4xl text-sand sm:text-5xl">Finding your season</h1>
          </div>
        }
      >
        <Roster params={params} />
      </Suspense>
    </main>
  );
}
