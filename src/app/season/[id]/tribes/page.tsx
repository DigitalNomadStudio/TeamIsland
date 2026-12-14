import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { TribesScreen } from "@/components/tribes/TribesScreen";

export const metadata: Metadata = {
  title: "The tribes · TeamIsland",
};

async function Tribes({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TribesScreen seasonId={id} />;
}

export default function TribesPage({ params }: { params: Promise<{ id: string }> }) {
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
            <h1 className="text-4xl text-sand sm:text-5xl">One moment</h1>
          </div>
        }
      >
        <Tribes params={params} />
      </Suspense>
    </main>
  );
}
