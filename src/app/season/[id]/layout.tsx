import { Suspense } from "react";
import { FacesLoader, FacesProvider } from "@/components/faces/SeasonFaces";
import { TestSeasonBar } from "@/components/test-season/TestSeasonBar";

type Params = Promise<{ id: string }>;

/** The id is runtime data, so it streams. */
async function Faces({ params }: { params: Params }) {
  const { id } = await params;
  return <FacesLoader seasonId={id} />;
}

async function Bar({ params }: { params: Params }) {
  const { id } = await params;
  return <TestSeasonBar seasonId={id} />;
}

/** Every screen of a season: everybody's faces, and the Next bar under it when it is a test season. */
export default function SeasonLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  return (
    <FacesProvider>
      {children}
      <Suspense fallback={null}>
        <Faces params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <Bar params={params} />
      </Suspense>
    </FacesProvider>
  );
}
