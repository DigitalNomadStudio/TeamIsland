"use client";

/**
 * What to do while the photo is on its way, and a buzz for when it lands. Asked for here and
 * not before, because this is the one moment it is plain what the buzz is for.
 */
import { useEffect, useState } from "react";
import { pushState, turnOnPush, type PushState } from "@/lib/firebase/push";

const WAITING: Record<PushState, string> = {
  "not-set-up": "It comes back here. Open this page again to look.",
  unsupported: "It comes back here. Open this page again to look.",
  blocked: "It comes back here. Notifications are off in your phone's settings, so open this page again to look.",
  "add-to-home-screen":
    "It comes back here. Open this page again to look. For a buzz on an iPhone, add TeamIsland to your home screen and open it from there.",
  ask: "It comes back here.",
  allowed: "You can close this. Your phone will buzz when the photo lands.",
};

export function Buzz({ uid }: { uid: string }) {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);

  // Read after the page is up, because it depends on the phone. One that has already said
  // yes is saved again without asking, in case it was saved for somebody else or forgotten.
  useEffect(() => {
    let live = true;
    void (async () => {
      const now = await pushState();
      const then = now === "allowed" ? await turnOnPush(uid).catch(() => "ask" as const) : now;
      if (live) setState(then);
    })();
    return () => {
      live = false;
    };
  }, [uid]);

  async function turnOn() {
    setBusy(true);
    setProblem(false);
    try {
      setState(await turnOnPush(uid));
    } catch {
      setProblem(true);
    } finally {
      setBusy(false);
    }
  }

  if (!state) return null;
  return (
    <div className="mt-6 rounded-2xl border border-edge bg-night-2 p-5 text-center">
      <p role="status" className="text-txt">
        {WAITING[state]}
      </p>
      {state === "ask" ? (
        <button
          type="button"
          onClick={() => void turnOn()}
          disabled={busy}
          className="mt-3 min-h-11 w-full rounded-full border border-gold py-3 font-semibold text-gold disabled:opacity-50"
        >
          {busy ? "One moment…" : "Buzz me when it lands"}
        </button>
      ) : null}
      {problem ? (
        <p role="alert" className="mt-2 text-sm text-fire">
          That didn&apos;t work. Try again in a moment.
        </p>
      ) : null}
    </div>
  );
}
