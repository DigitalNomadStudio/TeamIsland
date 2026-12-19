import { connection } from "next/server";
import { Suspense } from "react";
import { RemovePhoto } from "@/components/camera-link/RemovePhoto";
import { getAdminDb } from "@/lib/firebase/admin";
import { receiptIsLive } from "@/lib/firebase/far-server";
import { testReceiptIsLive } from "@/lib/firebase/far-test-server";

async function Photo({ params }: { params: Promise<{ receipt: string }> }) {
  // The database client makes up random numbers as it goes, which is only allowed once somebody is asking.
  await connection();
  const { receipt } = await params;
  const db = getAdminDb();
  if (db && ((await receiptIsLive(db, receipt)) || (await testReceiptIsLive(db, receipt)))) return <RemovePhoto receipt={receipt} />;
  return (
    <div>
      <h1 className="text-4xl text-sand">No photo here</h1>
      <p className="mt-3 text-lg text-txt">
        It has already been deleted, or part of the link is missing.
      </p>
    </div>
  );
}

export default function RemovePhotoPage({ params }: { params: Promise<{ receipt: string }> }) {
  return (
    <Suspense fallback={<h1 className="text-4xl text-sand">One moment</h1>}>
      <Photo params={params} />
    </Suspense>
  );
}
