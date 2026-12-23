"use client";

import { useState } from "react";
import { todayISO } from "@/modules/game-core";
import { CameraPractice } from "@/components/challenge/surfaces/CameraPractice";

/** A camera test while everybody waits, so nobody finds out theirs is blocked with a clock running. */
export function LoungeCamera({ name }: { name: string }) {
  const [stamp, setStamp] = useState<{ date: string; time: string; playerName: string } | null>(null);
  if (stamp) {
    return (
      <div className="mt-4 max-w-md">
        <CameraPractice stamp={stamp} onReady={() => setStamp(null)} />
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => {
        const now = new Date();
        setStamp({ date: todayISO(now), time: now.toTimeString().slice(0, 5), playerName: name });
      }}
      className="mt-3 rounded-full border border-edge px-5 py-3 text-txt hover:border-gold"
    >
      Test my camera
    </button>
  );
}
