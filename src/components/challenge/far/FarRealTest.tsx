"use client";

/**
 * Faraway Friends with a real friend and no season: the real link, the real photo and the
 * real kilometres. It needs a sign-in, so the photo comes back to one person and nobody else.
 */
import { useCallback, useEffect, useState } from "react";
import { SignInPanel } from "@/components/account/SignInPanel";
import { checkMyTest, clearMyTest, loadMyTestPhoto, makeMyTest } from "@/app/try/far-actions";
import { useUser } from "@/lib/firebase/auth";
import type { MyFar } from "@/lib/firebase/far-server";
import { FarLink } from "./FarLink";

const SIGNED_OUT = "Sign in again.";
const NO_SIGNAL = "No signal. Try again in a moment.";

export function FarRealTest() {
  const { user, loading, configured } = useUser();
  const [mine, setMine] = useState<MyFar | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // The same function from one render to the next, so the wait between looks isn't restarted.
  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const answer = await checkMyTest(await user.getIdToken());
      if (answer.ok) setMine(answer.mine);
      setProblem(answer.ok ? null : answer.message);
    } catch {
      setProblem(NO_SIGNAL);
    }
  }, [user]);

  // Fetch on open. State is set from the server's answer, never synchronously here.
  useEffect(() => {
    void (async () => refresh())();
  }, [refresh]);

  async function startAgain() {
    if (!user) return;
    try {
      const answer = await clearMyTest(await user.getIdToken());
      if (answer.ok) setMine({ photo: "none" });
      setProblem(answer.ok ? null : answer.message);
    } catch {
      setProblem(NO_SIGNAL);
    }
  }

  if (!configured) return <p className="text-txt">This copy of the app can&apos;t send a real link.</p>;
  if (loading) return <p className="text-txt">One moment…</p>;
  if (!user) {
    return (
      <div>
        <p className="mb-5 text-txt">Sign in first, so the photo comes back to you and nobody else.</p>
        <SignInPanel onDone={() => undefined} />
      </div>
    );
  }

  const trouble = problem ? (
    <p role="alert" className="mb-4 rounded-xl border border-fire p-4 text-txt">
      {problem}
    </p>
  ) : null;
  if (!mine) return trouble ?? <p className="text-txt">One moment…</p>;

  return (
    <div>
      {trouble}
      <FarLink
        far={{
          mine,
          from: "here",
          alone: true,
          urlFor: (token) => `${window.location.origin}/c/${token}`,
          makeLink: async (place) => {
            if (!user) return SIGNED_OUT;
            const answer = await makeMyTest(await user.getIdToken(), place);
            if (!answer.ok) return answer.message;
            setMine({ photo: "none", token: answer.token });
            return null;
          },
          refresh,
          loadPhoto: async () => loadMyTestPhoto(await user.getIdToken()),
        }}
      />
      {mine.token ? (
        <div className="mt-8 border-t border-edge pt-5 text-center">
          <p className="text-sm text-mute">Only you can see this. It&apos;s all deleted a day after you make the link.</p>
          <button type="button" onClick={() => void startAgain()} className="mt-2 min-h-11 text-sm text-gold underline">
            Delete it now and start again
          </button>
        </div>
      ) : null}
    </div>
  );
}
