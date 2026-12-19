import { Suspense } from "react";
import { CameraLinkScreen } from "@/components/camera-link/CameraLinkScreen";

/** The link is only known when somebody opens it, so that part streams in behind the shell. */
async function Opened({ params }: { params: Promise<{ token: string }> }) {
  return <CameraLinkScreen token={(await params).token} />;
}

export default function CameraLinkPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<h1 className="text-4xl text-sand">One moment</h1>}>
      <Opened params={params} />
    </Suspense>
  );
}
