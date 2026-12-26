"use client";

/**
 * "Feedback for Claude": a button that opens a box to write in, over whatever page they
 * are on. The page goes with the note, so nobody has to say where they were.
 */
import { useRef, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import { KIND_WORDS, MAX_FEEDBACK_CHARS, readPath, type FeedbackKind } from "@/modules/feedback";
import { sendFeedback } from "@/app/feedback/actions";

const KINDS = Object.keys(KIND_WORDS) as FeedbackKind[];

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
  const [text, setText] = useState("");
  const [kind, setKind] = useState<FeedbackKind>("change");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function send() {
    if (busy || !text.trim()) return;
    setBusy(true);
    setProblem(null);
    try {
      const screen = `${window.innerWidth} x ${window.innerHeight}`;
      const answer = await sendFeedback(await user.getIdToken(), user.displayName ?? "", { text, kind, path, moment, screen });
      if (!answer.ok) {
        setProblem(answer.message);
        return;
      }
      setText("");
      setSent(true);
      onSent?.();
    } catch {
      // What they wrote stays in the box.
      setProblem("No signal. Your words are still here, so press Send again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSent(false);
          setProblem(null);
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
        {sent ? (
          <div className="mt-4">
            <p role="status" className="text-lg text-sand">
              Saved. Claude will see it next time.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <button type="button" onClick={() => setSent(false)} className="rounded-full bg-gold px-5 py-2 font-semibold text-night">
                Write another
              </button>
              <Link href="/feedback" className="text-gold underline">
                See all the feedback
              </Link>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-1 text-sm text-mute">
              About this page: {readPath(path).page}
              {moment ? `. ${moment}` : ""}
            </p>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="What kind">
              {KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kind === k}
                  onClick={() => setKind(k)}
                  className={`rounded-full border px-4 py-1.5 text-sm ${kind === k ? "border-gold bg-gold/15 text-gold" : "border-edge text-txt"}`}
                >
                  {KIND_WORDS[k]}
                </button>
              ))}
            </div>
            <textarea
              aria-label="Your feedback"
              value={text}
              maxLength={MAX_FEEDBACK_CHARS}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              placeholder="What would you change?"
              className="mt-4 w-full rounded-md border border-edge bg-night px-3 py-2 text-base text-sand outline-none focus:border-gold"
            />
            {problem ? (
              <p role="alert" className="mt-2 text-sm text-fire">
                {problem}
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => void send()}
              disabled={busy || !text.trim()}
              className="mt-3 w-full rounded-full bg-gold py-3 font-semibold text-night disabled:opacity-50"
            >
              {busy ? "Sending…" : "Send"}
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
