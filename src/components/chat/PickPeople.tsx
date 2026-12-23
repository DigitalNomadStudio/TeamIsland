"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "firebase/auth";
import { bandanaName, type Player } from "@/modules/game-core";
import { startChat } from "@/app/season/[id]/chats/actions";
import { Bandana } from "@/components/tribes/parts";

export interface Pickable {
  player: Player;
  /** Shown beside the name when both tribes are on the list, so nobody tells the wrong side. */
  tribe?: { name: string; colour: string };
}

/** Pick one person for a private chat, or several for a group. */
export function PickPeople({
  seasonId,
  people,
  user,
  onCancel,
}: {
  seasonId: string;
  people: Pickable[];
  user: User;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Somebody whose torch goes out while this is open drops off the list, and out of the group.
  const picked = chosen.filter((id) => people.some((p) => p.player.id === id));

  function toggle(id: string) {
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  }

  async function start() {
    if (picked.length === 0 || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const kind = picked.length > 1 ? "alliance" : "private";
      const answer = await startChat(await user.getIdToken(), seasonId, kind, picked);
      if (answer.ok && answer.roomId) {
        router.push(`/season/${seasonId}/chats/${encodeURIComponent(answer.roomId)}`);
        return;
      }
      setProblem(answer.message ?? "That did not go through.");
    } catch {
      setProblem("No signal. Try again.");
    }
    setBusy(false);
  }

  return (
    <div>
      <p className="text-mute">Tap who you want. One person makes a private chat. Nobody else can see it.</p>
      <ul className="mt-4 space-y-2">
        {people.map(({ player, tribe }) => {
          const on = picked.includes(player.id);
          return (
            <li key={player.id}>
              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-lg text-sand transition ${
                  on ? "border-gold bg-gold/10" : "border-edge bg-night-2"
                }`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => toggle(player.id)}
                  className="size-5 shrink-0 accent-[var(--color-gold)]"
                />
                <span className="min-w-0 flex-1 truncate">{player.displayName}</span>
                {tribe ? (
                  <span className="flex shrink-0 items-center gap-2 text-sm text-mute" title={bandanaName(tribe.colour)}>
                    {tribe.name}
                    <Bandana colour={tribe.colour} />
                  </span>
                ) : null}
              </label>
            </li>
          );
        })}
      </ul>
      {problem ? (
        <p role="alert" className="mt-3 text-sm text-fire">
          {problem}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => void start()}
        disabled={picked.length === 0 || busy}
        className="mt-5 w-full rounded-full bg-fire py-4 font-display text-xl text-night disabled:opacity-50"
      >
        {picked.length === 0
          ? "Pick somebody first"
          : picked.length === 1
            ? "Start a private chat"
            : `Start a group of ${picked.length + 1}`}
      </button>
      <button type="button" onClick={onCancel} className="mt-3 w-full rounded-full border border-edge py-3 text-txt">
        Back to the chats
      </button>
    </div>
  );
}
