import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getChallenge } from "@/modules/challenge-engine";
import { MarkPanel } from "@/components/try/MarkPanel";
import { TryChallenge } from "@/components/try/TryChallenge";
import { TEN } from "@/components/try/ten";

export const metadata: Metadata = {
  title: "Try it · TeamIsland",
  robots: { index: false },
};

/** Keyed on the challenge, so going on to the next one starts it fresh. */
async function Try({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const challenge = getChallenge(id);
  if (!challenge || !TEN.some((t) => t.id === id && t.ready)) notFound();
  return (
    <>
      <TryChallenge key={id} challenge={challenge} />
      <MarkPanel key={`mark-${id}`} id={id} />
    </>
  );
}

export default function TryChallengePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main>
      <nav className="flex items-center justify-between border-b border-edge px-4 py-3">
        <Link href="/try" className="py-2 text-sm text-mute hover:text-gold">
          ← All the challenges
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
        <Try params={params} />
      </Suspense>
    </main>
  );
}
