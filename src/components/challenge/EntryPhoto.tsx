"use client";

import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { loadEntryPhoto } from "@/app/season/[id]/challenges/actions";

/** One entry's photo. Fetched on its own, because they are big and most of a ladder is not. */
export function EntryPhoto({ user, seasonId, entryId, alt }: { user: User; seasonId: string; entryId: string; alt: string }) {
  const [image, setImage] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let stopped = false;
    void (async () => {
      const got = await loadEntryPhoto(await user.getIdToken(), seasonId, entryId).catch(() => null);
      if (!stopped) setImage(got);
    })();
    return () => {
      stopped = true;
    };
  }, [user, seasonId, entryId]);

  if (!image) {
    return (
      <p className="mt-2 flex h-24 items-center justify-center rounded-xl border border-dashed border-edge text-xs text-mute">
        {image === undefined ? "Getting the photo…" : "The photo isn't here."}
      </p>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={image} alt={alt} className="mt-2 w-full rounded-xl border border-edge" />;
}
