"use client";

import { useEffect, useState } from "react";
import { pushState, turnOnPush, type PushState } from "@/lib/firebase/push";

const WORDS: Record<PushState, { line: string; button?: string }> = {
  "not-set-up": { line: "Notifications are not switched on for this build yet." },
  unsupported: { line: "This browser cannot show notifications. Keep the app open on council night." },
  "add-to-home-screen": {
    line: "On an iPhone, add TeamIsland to your home screen first: tap Share, then Add to Home Screen. Open it from there and this button will work.",
  },
  blocked: { line: "Notifications are blocked for TeamIsland. Turn them back on in your phone's settings." },
  ask: {
    line: "Get a buzz when a challenge drops, when council opens and when the votes are read.",
    button: "Turn on notifications",
  },
  allowed: { line: "Notifications are on for this phone." },
};

/**
 * One button that asks, once, and then says plainly where things stand.
 *
 * The state is read in an effect and after a tap, never during render, because
 * it depends on the phone and the server would render something different.
 */
export function NotifyButton({ uid }: { uid: string }) {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    pushState().then((s) => {
      if (live) setState(s);
    });
    return () => {
      live = false;
    };
  }, []);

  if (!state) return null;
  const words = WORDS[state];

  async function turnOn() {
    setBusy(true);
    setProblem(null);
    try {
      setState(await turnOnPush(uid));
    } catch {
      setProblem("That did not work. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-md border border-edge bg-night-2 p-4">
      <p className="text-sm text-txt">{words.line}</p>
      {words.button ? (
        <button
          type="button"
          onClick={turnOn}
          disabled={busy}
          className="mt-3 rounded-full bg-fire px-5 py-2.5 font-semibold text-night transition hover:bg-gold disabled:opacity-50"
        >
          {busy ? "Asking your phone" : words.button}
        </button>
      ) : null}
      {problem ? <p className="mt-2 text-sm text-fire">{problem}</p> : null}
    </div>
  );
}
