import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getChallenge } from "@/modules/challenge-engine";
import { ChallengePlay } from "@/components/challenge/ChallengePlay";

export const metadata: Metadata = {
  title: "Challenge · TeamIsland",
};

/** The id is runtime data, so it streams, same as the join and roster routes. */
async function Play({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const challenge = getChallenge(id);
  if (!challenge) notFound();
  return <ChallengePlay challenge={challenge} />;
}

export default function PlayChallengePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main>
      <nav className="flex items-center justify-between border-b border-edge px-4 py-3">
        <Link href="/play" className="text-sm text-mute hover:text-gold">
          ← All challenges
        </Link>
        <span className="font-display text-lg text-sand">TeamIsland</span>
      </nav>
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-md px-4 py-8">
            <h1 className="text-4xl text-sand">Opening it up</h1>
          </div>
        }
      >
        <Play params={params} />
      </Suspense>
    </main>
  );
}
