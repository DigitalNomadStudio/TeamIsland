export const metadata = { title: "No signal · TeamIsland" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 text-center">
      <h1 className="text-4xl text-sand">No signal</h1>
      <p className="mt-3 text-mute">
        The island is still there. Challenges, chats and votes need a connection, so find some bars
        and open it again.
      </p>
    </main>
  );
}
