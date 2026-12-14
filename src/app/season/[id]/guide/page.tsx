import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SeasonGuideScreen } from "@/components/guide/SeasonGuideScreen";

export const metadata: Metadata = {
  title: "How the island works · TeamIsland",
};

async function Guide({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SeasonGuideScreen seasonId={id} />;
}

export default function SeasonGuidePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main>
      <nav className="border-b border-edge px-4 py-3 lg:px-8">
        <Link href="/" className="font-display text-xl text-sand hover:text-gold">
          TeamIsland
        </Link>
      </nav>
      <Suspense
        fallback={
          <div className="mx-auto max-w-xl px-4 py-8">
            <h1 className="text-4xl text-sand sm:text-5xl">One moment</h1>
          </div>
        }
      >
        <Guide params={params} />
      </Suspense>
    </main>
  );
}
