"use client";

/**
 * The box to write in. The page goes with the note, so nobody has to say where they were.
 * Somebody who isn't signed in can use it on a challenge, and is asked for a name.
 */
import { useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import { KIND_WORDS, MAX_FEEDBACK_CHARS, MAX_GUEST_CHARS, MAX_NAME_CHARS, readPath, type FeedbackKind } from "@/modules/feedback";
import { sendFeedback, sendGuestFeedback } from "@/app/feedback/actions";

const KINDS = Object.keys(KIND_WORDS) as FeedbackKind[];

export function FeedbackForm({
  user,
  path,
  moment,
  about,
  onSent,
  opened = 0,
}: {
  user: User | null;
  path: string;
  moment?: string;
  /** What it is about, when the page's own name isn't enough. */
  about?: string;
  onSent?: () => void;
  /** Changes each time it is opened again. */
  opened?: number;
}) {
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState<FeedbackKind>("change");
  const [busy, setBusy] = useState(false);
  /** The opening it was last sent or refused on. */
  const [sent, setSent] = useState<number | null>(null);
  const [problem, setProblem] = useState<{ opened: number; says: string } | null>(null);

  async function send() {
    if (busy || !text.trim()) return;
    setBusy(true);
    setProblem(null);
    try {
      const draft = { text, kind, path, moment, screen: `${window.innerWidth} x ${window.innerHeight}` };
      const answer = user ? await sendFeedback(await user.getIdToken(), user.displayName ?? "", draft) : await sendGuestFeedback(name, draft);
      if (!answer.ok) {
        setProblem({ opened, says: answer.message });
        return;
      }
      setText("");
      setSent(opened);
      onSent?.();
    } catch {
      // What they wrote stays in the box.
      setProblem({ opened, says: "No signal. Your words are still here, so press Send again in a moment." });
    } finally {
      setBusy(false);
    }
  }

  if (sent === opened) {
    return (
      <div className="mt-4">
        <p role="status" className="text-lg text-sand">
          Saved. Claude will see it next time.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => setSent(null)} className="rounded-full bg-gold px-5 py-2 font-semibold text-night">
            Write another
          </button>
          {user ? (
            <Link href="/feedback" className="text-gold underline">
              See all the feedback
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <>
      <p className="mt-1 text-sm text-mute">
        {about ?? `About this page: ${readPath(path).page}${moment ? `. ${moment}` : ""}`}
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
      {user ? null : (
        <input
          aria-label="Your first name"
          value={name}
          maxLength={MAX_NAME_CHARS}
          onChange={(e) => setName(e.target.value)}
          autoComplete="given-name"
          placeholder="Your first name (if you like)"
          className="mt-4 w-full rounded-md border border-edge bg-night px-3 py-2 text-base text-sand outline-none focus:border-gold"
        />
      )}
      <textarea
        aria-label="Your feedback"
        value={text}
        maxLength={user ? MAX_FEEDBACK_CHARS : MAX_GUEST_CHARS}
        onChange={(e) => setText(e.target.value)}
        rows={user ? 5 : 4}
        placeholder="What would you change?"
        className="mt-4 w-full rounded-md border border-edge bg-night px-3 py-2 text-base text-sand outline-none focus:border-gold"
      />
      {problem?.opened === opened ? (
        <p role="alert" className="mt-2 text-sm text-fire">
          {problem.says}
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
  );
}
