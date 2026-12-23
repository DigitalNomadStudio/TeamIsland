import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { IdolScreen } from "@/components/challenge/IdolScreen";

export const metadata: Metadata = {
  title: "Just for you · TeamIsland",
};

/** Same reason as the other season routes: the id is runtime data, so it streams. */
async function Screen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <IdolScreen seasonId={id} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main>
      <nav className="border-b border-edge px-4 py-3 lg:px-8">
        <Link href="/" className="font-display text-xl text-sand hover:text-gold">
          TeamIsland
        </Link>
      </nav>
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-md px-4 py-8">
            <h1 className="text-4xl text-sand">One moment</h1>
          </div>
        }
      >
        <Screen params={params} />
      </Suspense>
    </main>
  );
}
