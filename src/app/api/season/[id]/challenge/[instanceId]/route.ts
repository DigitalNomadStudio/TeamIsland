/**
 * Has anything changed in this challenge? Asked every few seconds by a screen that is
 * open on it, so every phone moves to the results when it closes. A plain request and not
 * a server action, because those go one at a time and this must never hold up an entry.
 */
import { connection, NextResponse } from "next/server";
import { nowMs } from "@/modules/game-core";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import { challengeBeatFor } from "@/lib/firebase/challenges-server";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; instanceId: string }> }) {
  await connection();
  const caller = await whoIsAsking((request.headers.get("authorization") ?? "").replace(/^Bearer /, ""));
  if (!caller.ok) return NextResponse.json(null);
  const { id, instanceId } = await params;
  return NextResponse.json(await challengeBeatFor(caller.db, caller.uid, id, instanceId, nowMs()));
}
