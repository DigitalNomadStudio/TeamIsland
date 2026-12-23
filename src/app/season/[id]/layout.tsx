import { Suspense } from "react";
import { TestSeasonBar } from "@/components/test-season/TestSeasonBar";

/** The id is runtime data, so it streams. */
async function Bar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TestSeasonBar seasonId={id} />;
}

/** Every screen of a season, with the Next bar under it when it is a test season. */
export default function SeasonLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  return (
    <>
      {children}
      <Suspense fallback={null}>
        <Bar params={params} />
      </Suspense>
    </>
  );
}
