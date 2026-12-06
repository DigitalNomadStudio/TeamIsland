import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { JoinScreen } from "@/components/roster/JoinScreen";

export const metadata: Metadata = {
  title: "Join a season · TeamIsland",
  description: "Take your spot on the island.",
};

/**
 * The code comes from the URL, so it cannot be known at build time. The shell
 * prerenders and the code-dependent part streams in behind it: `cacheComponents`
 * is on, and it will not let a route block the page load on runtime data.
 */
async function Joiner({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <JoinScreen code={code} />;
}

export default function JoinPage({ params }: { params: Promise<{ code: string }> }) {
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
            <h1 className="text-4xl text-sand sm:text-5xl">Finding the island</h1>
          </div>
        }
      >
        <Joiner params={params} />
      </Suspense>
    </main>
  );
}
