"use client";

/**
 * For whoever runs a junior season: set the town everybody is measured from, and look at
 * each photo before any player does. It shows nothing to anybody else, and no season can
 * reach it until the junior version is switched on (`junior.ts`).
 */
import { useCallback, useEffect, useState } from "react";
import { useUser } from "@/lib/firebase/auth";
import { whereAmI } from "@/components/camera-link/place";
import type { Overseen } from "@/lib/firebase/far-server";
import { letThrough, loadOverseen, setTown, takeDownPhoto } from "@/app/season/[id]/challenges/far-actions";

const button = "min-h-11 rounded-full border border-edge px-4 text-txt disabled:opacity-50";

export function FarOverseer({ seasonId, instanceId }: { seasonId: string; instanceId: string }) {
  const { user } = useUser();
  const [seen, setSeen] = useState<Overseen | null>(null);
  const [town, setTownName] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (user) setSeen(await loadOverseen(await user.getIdToken(), seasonId, instanceId).catch(() => null));
  }, [user, seasonId, instanceId]);

  // Fetch on open. State is set from the server's answer, never synchronously here.
  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  if (!user || !seen) return null;

  async function run(ask: (idToken: string) => Promise<{ ok: boolean; message?: string }>) {
    if (!user || busy) return;
    setBusy(true);
    try {
      const answer = await ask(await user.getIdToken());
      setProblem(answer.ok ? null : (answer.message ?? "That didn't go through."));
      if (answer.ok) await load();
    } catch {
      setProblem("No signal. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto mt-8 w-full max-w-md rounded-2xl border border-gold/50 bg-night-2 p-5">
      <h2 className="text-2xl text-gold">Only you can see this part</h2>

      <h3 className="mt-4 text-lg text-sand">The town they&apos;re measured from</h3>
      <p className="mt-1 text-txt">
        {seen.town ? `Set to ${seen.town}. ` : "Nobody can send a link until this is set. "}
        We never ask a child&apos;s phone where it is. Stand anywhere in your town and set it from yours.
      </p>
      <label className="mt-3 block text-sm text-mute">
        The town&apos;s name
        <input
          value={town}
          onChange={(e) => setTownName(e.target.value)}
          maxLength={60}
          className="mt-1 w-full rounded-lg border border-edge bg-night p-3 text-txt"
        />
      </label>
      <button
        type="button"
        disabled={busy || !town.trim()}
        onClick={() =>
          void run(async (idToken) => {
            const where = await whereAmI();
            return where.ok ? setTown(idToken, seasonId, town, where.place) : where;
          })
        }
        className={`mt-3 w-full ${button}`}
      >
        {seen.town ? "Change the town" : "Set the town"}
      </button>

      <h3 className="mt-6 text-lg text-sand">Photos to look at</h3>
      {seen.waiting.length === 0 ? <p className="mt-1 text-mute">None waiting.</p> : null}
      <ul className="mt-2 space-y-5">
        {seen.waiting.map((w) => (
          <li key={w.entryId}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={w.image} alt={`Sent back for ${w.playerName}`} className="max-h-96 w-full rounded-2xl border border-edge object-contain" />
            <p className="mt-2 text-txt">For {w.playerName}. Is this a grown-up, and fit for the whole team to see?</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" disabled={busy} onClick={() => void run((t) => takeDownPhoto(t, seasonId, w.entryId))} className={button}>
                Delete it
              </button>
              <button type="button" disabled={busy} onClick={() => void run((t) => letThrough(t, seasonId, w.entryId))} className={`${button} border-leaf`}>
                Let them see it
              </button>
            </div>
          </li>
        ))}
      </ul>
      {problem ? <p role="alert" className="mt-3 text-sm text-fire">{problem}</p> : null}
    </section>
  );
}
