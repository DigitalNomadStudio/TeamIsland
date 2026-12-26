"use client";

/** Every note, still to do first. Claude reads this page, so everything about a note is on it in words. */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "firebase/auth";
import {
  KIND_WORDS,
  MAX_ANSWER_CHARS,
  STATUS_WORDS,
  notesAsText,
  type FeedbackNote,
  type FeedbackStatus,
} from "@/modules/feedback";
import { answerFeedback, listFeedback } from "@/app/feedback/actions";
import { useUser } from "@/lib/firebase/auth";
import { SignInPanel } from "@/components/account/SignInPanel";
import { FeedbackButton } from "./FeedbackButton";

const STATUSES = Object.keys(STATUS_WORDS) as FeedbackStatus[];

export function FeedbackList() {
  const { user, loading, configured } = useUser();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 lg:px-8">
      <h1 className="text-4xl text-sand sm:text-5xl">Feedback for Claude</h1>
      {!configured ? (
        <p className="mt-3 text-mute">No database behind this build.</p>
      ) : loading ? (
        <p className="mt-3 text-mute">One moment.</p>
      ) : user ? (
        <Notes user={user} />
      ) : (
        <div className="mt-6">
          <SignInPanel onDone={() => undefined} />
        </div>
      )}
    </div>
  );
}

function Notes({ user }: { user: User }) {
  const [notes, setNotes] = useState<FeedbackNote[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const ask = useCallback(async () => {
    try {
      const answer = await listFeedback(await user.getIdToken());
      if (answer.ok) {
        setNotes(answer.notes);
        setProblem(null);
      } else setProblem(answer.message);
    } catch {
      setProblem("That did not load. Check your signal and open the page again.");
    }
  }, [user]);

  // Set from the answer only.
  useEffect(() => {
    void (async () => ask())();
  }, [ask]);

  const count = (s: FeedbackStatus) => (notes ?? []).filter((n) => n.status === s).length;
  return (
    <>
      <p className="mt-3 max-w-prose text-mute">
        What you and the people you have tested with have written, and what anybody has said about a challenge they tried. Each note keeps the page it was written on.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <FeedbackButton user={user} path="/feedback" onSent={() => void ask()} />
        {notes && notes.length > 0 ? (
          <button
            type="button"
            onClick={() => void navigator.clipboard.writeText(notesAsText(notes)).then(() => setCopied(true))}
            className="rounded-full border border-edge px-5 py-2 text-txt hover:border-gold"
          >
            {copied ? "Copied" : "Copy it all"}
          </button>
        ) : null}
      </div>
      {problem ? (
        <p role="alert" className="mt-4 text-fire">
          {problem}
        </p>
      ) : null}
      {notes === null ? (
        problem ? null : <p className="mt-6 text-mute">One moment.</p>
      ) : (
        <>
          <p className="mt-6 text-sand" role="status">
            {STATUSES.map((s) => `${STATUS_WORDS[s]}: ${count(s)}`).join(" · ")}
          </p>
          <ul className="mt-4 space-y-4">
            {notes.map((n) => (
              <Note key={`${n.id}-${n.updatedAt}`} note={n} user={user} onChanged={ask} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Note({ note, user, onChanged }: { note: FeedbackNote; user: User; onChanged: () => Promise<void> }) {
  const [answer, setAnswer] = useState(note.answer ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function mark(status: FeedbackStatus) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const said = await answerFeedback(await user.getIdToken(), note.id, status, answer);
      if (said.ok) await onChanged();
      else setProblem(said.message);
    } catch {
      setProblem("That did not go through. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={`rounded-2xl border border-edge bg-night-2 p-4 ${note.status === "done" ? "opacity-70" : ""}`}>
      <p className="text-sm text-gold">
        {STATUS_WORDS[note.status]} · {KIND_WORDS[note.kind]}
      </p>
      <p className="mt-2 text-lg break-words whitespace-pre-wrap text-sand">{note.text}</p>
      <p className="mt-3 text-sm break-words text-mute">
        {note.authorName},{" "}
        {new Date(note.createdAt).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
        . Page:{" "}
        <Link href={note.path} className="underline">
          {note.page}
        </Link>
        {note.challenge ? `, ${note.challenge.name} (${note.challenge.id})` : ""} ({note.path}).
        {note.moment ? ` At the time: ${note.moment}.` : ""}
        {note.screen ? ` Screen ${note.screen}.` : ""}
      </p>
      <label className="mt-3 block">
        <span className="mb-1 block text-sm text-mute">Answer</span>
        <textarea
          rows={2}
          value={answer}
          maxLength={MAX_ANSWER_CHARS}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="What was done, or a question back"
          className="w-full rounded-md border border-edge bg-night px-3 py-2 text-base text-sand outline-none focus:border-gold"
        />
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy}
            aria-pressed={note.status === s}
            onClick={() => void mark(s)}
            className={`rounded-full border px-4 py-1.5 text-sm disabled:opacity-50 ${
              note.status === s ? "border-gold text-gold" : "border-edge text-txt"
            }`}
          >
            {STATUS_WORDS[s]}
          </button>
        ))}
      </div>
      {problem ? (
        <p role="alert" className="mt-2 text-sm text-fire">
          {problem}
        </p>
      ) : null}
    </li>
  );
}
