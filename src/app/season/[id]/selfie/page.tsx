import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SelfieScreen } from "@/components/faces/SelfieScreen";

export const metadata: Metadata = {
  title: "Your selfie · TeamIsland",
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
};

async function Selfie({ params, searchParams }: Props) {
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  return <SelfieScreen seasonId={id} from={from === "join" || from === "tribes" ? from : "lounge"} />;
}

export default function SelfiePage(props: Props) {
  return (
    <main>
      <nav className="border-b border-edge px-4 py-3 lg:px-8">
        <Link href="/" className="font-display text-xl text-sand hover:text-gold">
          TeamIsland
        </Link>
      </nav>
      <Suspense
        fallback={
          <div className="mx-auto max-w-md px-4 py-8">
            <h1 className="text-4xl text-sand">One moment</h1>
          </div>
        }
      >
        <Selfie {...props} />
      </Suspense>
    </main>
  );
}
