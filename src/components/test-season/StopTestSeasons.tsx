"use client";

import { useState } from "react";
import type { User } from "firebase/auth";
import { stopTestSeasons } from "@/app/test-season/actions";

/** A test season left alone keeps going by the calendar and keeps sending messages. */
export function StopTestSeasons({ user }: { user: User }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  async function stop() {
    if (busy) return;
    // It can't be started again, so it asks once.
    if (!sure) {
      setSure(true);
      setSaid(null);
      return;
    }
    setBusy(true);
    try {
      const answer = await stopTestSeasons(await user.getIdToken());
      if (!answer.ok) setSaid(answer.message);
      else if (answer.stopped === 0) setSaid("You have no test seasons going.");
      else setSaid(answer.stopped === 1 ? "Stopped. It won't send any more messages." : `All ${answer.stopped} stopped. They won't send any more messages.`);
    } catch {
      setSaid("That did not go through. Try again.");
    } finally {
      setBusy(false);
      setSure(false);
    }
  }

  return (
    <section className="mt-12 border-t border-edge pt-6">
      <h2 className="text-2xl text-sand">Finished with one?</h2>
      <p className="mt-1 max-w-prose text-mute">
        A test season keeps going by itself, and keeps sending messages, until you stop it.
      </p>
      <button
        type="button"
        onClick={() => void stop()}
        disabled={busy}
        className={`mt-4 rounded-full border px-5 py-2.5 disabled:opacity-50 ${sure ? "border-fire text-fire" : "border-edge text-txt"}`}
      >
        {busy ? "Stopping…" : sure ? "Stop them for good? Press again" : "Stop my test seasons"}
      </button>
      {said ? (
        <p role="status" className="mt-3 text-sand">
          {said}
        </p>
      ) : null}
    </section>
  );
}
