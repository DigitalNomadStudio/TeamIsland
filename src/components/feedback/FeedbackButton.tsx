"use client";

/**
 * "Feedback for Claude": a button that opens a box to write in, over whatever page they
 * are on.
 */
import { useRef, useState } from "react";
import type { User } from "firebase/auth";
import { FeedbackForm } from "./FeedbackForm";

export function FeedbackButton({
  user,
  path,
  moment,
  onSent,
  className = "",
}: {
  user: User;
  path: string;
  /** What is on in the season right now. */
  moment?: string;
  onSent?: () => void;
  className?: string;
}) {
  const box = useRef<HTMLDialogElement>(null);
  /** Up by one each time it opens, so "Saved" from last time is gone. What they were writing is kept. */
  const [opened, setOpened] = useState(0);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpened(opened + 1);
          box.current?.showModal();
        }}
        className={`rounded-full border border-edge px-5 py-2 text-txt hover:border-gold ${className}`}
      >
        Feedback for Claude
      </button>
      <dialog
        ref={box}
        aria-label="Feedback for Claude"
        className="m-auto max-h-[90dvh] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-gold bg-night-2 p-5 text-left text-txt backdrop:bg-black/70"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-2xl text-sand">Feedback for Claude</h2>
          <button type="button" onClick={() => box.current?.close()} className="shrink-0 rounded-full border border-edge px-4 py-1.5">
            Close
          </button>
        </div>
        <FeedbackForm user={user} path={path} moment={moment} onSent={onSent} opened={opened} />
      </dialog>
    </>
  );
}
