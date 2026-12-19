"use client";

import { useState } from "react";

/** Copies words, and says so. Falls back to showing them when the browser won't. */
export function CopyLink({ text, label = "Copy the link" }: { text: string; label?: string }) {
  const [state, setState] = useState<"ready" | "copied" | "stuck">("ready");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("stuck");
    }
  }

  return (
    <div className="mt-3">
      <button type="button" onClick={() => void copy()} className="w-full rounded-full border border-edge py-3 text-txt">
        {state === "copied" ? "Copied" : label}
      </button>
      {state === "stuck" ? (
        <p className="mt-2 rounded-xl border border-edge bg-night-2 p-3 text-sm break-all text-txt select-all">{text}</p>
      ) : null}
    </div>
  );
}
