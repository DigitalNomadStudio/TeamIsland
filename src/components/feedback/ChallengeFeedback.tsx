"use client";

import Link from "next/link";
import { getChallenge } from "@/modules/challenge-engine";
import { readPath } from "@/modules/feedback";
import { useUser } from "@/lib/firebase/auth";
import { FeedbackForm } from "./FeedbackForm";

/** The box to write in at the foot of a challenge to try. For anybody, signed in or not. */
export function ChallengeFeedback({ path }: { path: string }) {
  const { user, loading, configured } = useUser();
  const challenge = getChallenge(readPath(path).challengeId ?? "");
  // Waits for the sign-in, so nobody signed in is asked for a name.
  if (!configured || loading || !challenge) return null;
  return (
    <section
      aria-label="Feedback for Claude"
      className="mx-auto w-full max-w-md px-4 pt-6 pb-[calc(2rem+env(safe-area-inset-bottom))]"
    >
      <div className="rounded-2xl border border-edge bg-night-2 p-5">
        <h2 className="font-display text-2xl text-sand">Feedback for Claude</h2>
        <FeedbackForm user={user} path={path} about={`What did you think of ${challenge.name}? The people building and testing the game will read this.`} />
      </div>
      {user ? (
        <p className="mt-3 text-center text-sm">
          <Link href="/feedback" className="text-mute underline hover:text-gold">
            See all the feedback
          </Link>
        </p>
      ) : null}
    </section>
  );
}
