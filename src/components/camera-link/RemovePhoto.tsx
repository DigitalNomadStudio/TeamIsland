"use client";

import { useState } from "react";
import { deleteMyPhoto } from "@/app/c/actions";

/** The person in the photo takes it down. No reason asked for, and no sign-in to find. */
export function RemovePhoto({ receipt }: { receipt: string }) {
  const [state, setState] = useState<"ready" | "busy" | "gone" | "stuck">("ready");

  async function remove() {
    setState("busy");
    try {
      setState((await deleteMyPhoto(receipt)).ok ? "gone" : "stuck");
    } catch {
      setState("stuck");
    }
  }

  if (state === "gone") {
    return (
      <div role="status">
        <h1 className="text-4xl text-sand">It&apos;s gone</h1>
        <p className="mt-3 text-lg text-txt">Your photo and your town have been deleted, and nobody in the game can see them any more.</p>
      </div>
    );
  }
  return (
    <div>
      <h1 className="text-4xl text-sand">Delete your photo?</h1>
      <p className="mt-3 text-lg text-txt">
        It goes for good, straight away. You don&apos;t have to say why, and the person you helped doesn&apos;t lose anything.
      </p>
      {state === "stuck" ? (
        <p role="alert" className="mt-4 rounded-xl border border-fire p-4 text-txt">
          That didn&apos;t go through, so your photo is still there. Try again in a moment.
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => void remove()}
        disabled={state === "busy"}
        className="mt-6 w-full rounded-full bg-fire py-4 text-lg font-semibold text-night disabled:opacity-50"
      >
        {state === "busy" ? "Deleting it…" : "Delete my photo"}
      </button>
    </div>
  );
}
