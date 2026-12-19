"use client";

/** The contact's side with nothing behind it, so anybody can see what they'd be asking of a friend. */
import type { LinkView } from "@/lib/firebase/far-server";
import { ContactCamera } from "./ContactCamera";

export function PracticeLink({ link }: { link: LinkView }) {
  return <ContactCamera link={link} practice onSend={async () => ({ ok: true, kept: true })} />;
}
