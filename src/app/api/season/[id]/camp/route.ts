/**
 * What is on at Camp, for whoever is asking. A plain request and not a server action,
 * because the screen asks every so often and actions go one at a time.
 */
import { connection, NextResponse } from "next/server";
import { nowMs } from "@/modules/game-core";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import { campFor, sitAtFire } from "@/lib/firebase/camp-server";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const caller = await whoIsAsking((request.headers.get("authorization") ?? "").replace(/^Bearer /, ""));
  if (!caller.ok) return NextResponse.json({ message: caller.message }, { status: 401 });
  const { id } = await params;
  const now = nowMs();
  const view = await campFor(caller.db, caller.uid, id, now);
  if (view?.fire) await sitAtFire(caller.db, caller.uid, id, view.fire.roomId, now);
  return NextResponse.json(view);
}
