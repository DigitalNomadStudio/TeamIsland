import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChatRoomScreen } from "@/components/chat/ChatRoomScreen";

export const metadata: Metadata = {
  title: "Chat · TeamIsland",
};

/** Both ids are runtime data, so it streams. The room id arrives encoded. */
async function Room({ params }: { params: Promise<{ id: string; room: string }> }) {
  const { id, room } = await params;
  return <ChatRoomScreen seasonId={id} roomId={decodeURIComponent(room)} />;
}

export default function ChatRoomPage({ params }: { params: Promise<{ id: string; room: string }> }) {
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
        <Room params={params} />
      </Suspense>
    </main>
  );
}
