import { Suspense } from "react";
import { CampLink } from "@/components/camp/CampLink";
import { FacesLoader, FacesProvider } from "@/components/faces/SeasonFaces";
import { TestSeasonBar } from "@/components/test-season/TestSeasonBar";

type Params = Promise<{ id: string }>;

/** The id is runtime data, so it streams. */
async function Faces({ params }: { params: Params }) {
  const { id } = await params;
  return <FacesLoader seasonId={id} />;
}

async function BackToCamp({ params }: { params: Params }) {
  const { id } = await params;
  return <CampLink seasonId={id} />;
}

async function Bar({ params }: { params: Params }) {
  const { id } = await params;
  return <TestSeasonBar seasonId={id} />;
}

/**
 * Every screen of a season: the Camp button that never leaves the top, everybody's faces,
 * and the Next bar under it when it is a test season.
 */
export default function SeasonLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  return (
    <FacesProvider>
      <div className="season-screens">
        {/* No height of its own, so it sits over the bar each screen starts with. */}
        <div className="sticky top-0 z-30 h-0">
          <Suspense fallback={null}>
            <BackToCamp params={params} />
          </Suspense>
        </div>
        {children}
      </div>
      <Suspense fallback={null}>
        <Faces params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <Bar params={params} />
      </Suspense>
    </FacesProvider>
  );
}
