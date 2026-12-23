/**
 * A test season's bar: GET says where it is up to, POST is the Next button. Who is
 * asking comes from the sign-in token in the Authorization header.
 */
import { connection, NextResponse } from "next/server";
import { nowMs } from "@/modules/game-core";
import { whoIsAsking } from "@/lib/firebase/caller-server";
import { nextInTestSeason, testSeasonStatusFor } from "@/lib/firebase/test-season-server";
import { getLineWriter } from "@/lib/host/writer-server";

type Context = { params: Promise<{ id: string }> };

async function asker(request: Request) {
  // Always at request time, never worked out once at build.
  await connection();
  const caller = await whoIsAsking((request.headers.get("authorization") ?? "").replace(/^Bearer /, ""));
  if (!caller.ok) return caller;
  // No notification service on the emulators.
  return process.env.FIRESTORE_EMULATOR_HOST ? { ...caller, sender: null } : caller;
}

export async function GET(request: Request, { params }: Context) {
  const caller = await asker(request);
  if (!caller.ok) return NextResponse.json(null);
  const { id } = await params;
  return NextResponse.json(
    await testSeasonStatusFor(caller.db, caller.sender, getLineWriter(), caller.uid, id, nowMs()),
  );
}

export async function POST(request: Request, { params }: Context) {
  const caller = await asker(request);
  if (!caller.ok) return NextResponse.json({ ok: false, message: caller.message });
  const { id } = await params;
  const { step } = (await request.json().catch(() => ({}))) as { step?: unknown };
  return NextResponse.json(
    await nextInTestSeason(caller.db, caller.sender, getLineWriter(), caller.uid, id, String(step), nowMs()),
  );
}
