/**
 * The map in Buried Treasure as one player may see it. Asked every few seconds by a phone
 * that is on it, so a dig on one phone shows on the rest of the tribe's. A plain request and
 * not a server action, because those go one at a time and this must never hold up a dig.
 */
import { connection, NextResponse } from "next/server";
import { nowMs } from "@/modules/game-core";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import { treasureViewFor } from "@/lib/firebase/treasure-server";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; instanceId: string }> }) {
  await connection();
  const caller = await whoIsAsking((request.headers.get("authorization") ?? "").replace(/^Bearer /, ""));
  if (!caller.ok) return NextResponse.json(null);
  const { id, instanceId } = await params;
  return NextResponse.json(await treasureViewFor(caller.db, caller.uid, id, instanceId, nowMs()));
}
