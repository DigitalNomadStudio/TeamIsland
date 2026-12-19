"use client";

/** A real camera link: asks the server what it is, and hands it the photo. */
import { useEffect, useState } from "react";
import { openLink, sendLinkPhoto } from "@/app/c/actions";
import type { LinkView } from "@/lib/firebase/far-server";
import { ContactCamera } from "./ContactCamera";
import { helperNumber, receiptFor, rememberReceipt } from "./memory";

export function CameraLinkScreen({ token }: { token: string }) {
  const [link, setLink] = useState<LinkView | null>(null);
  const [before, setBefore] = useState<string | undefined>(undefined);
  const [closed, setClosed] = useState<string | null>(null);

  useEffect(() => {
    let stopped = false;
    void (async () => {
      try {
        const answer = await openLink(token);
        if (stopped) return;
        if (answer.ok) {
          setBefore(receiptFor(token));
          setLink(answer.link);
        } else setClosed(answer.message);
      } catch {
        if (!stopped) setClosed("No signal. Open the link again in a moment.");
      }
    })();
    return () => {
      stopped = true;
    };
  }, [token]);

  if (closed) {
    return (
      <div>
        <h1 className="text-4xl text-sand">Nothing to do here</h1>
        <p className="mt-3 text-lg text-txt">{closed}</p>
      </div>
    );
  }
  if (!link) return <h1 className="text-4xl text-sand">One moment</h1>;

  return (
    <ContactCamera
      link={link}
      before={before}
      onSend={async (photo, place) => {
        const answer = await sendLinkPhoto(token, { photo, place, agreed: true, helper: helperNumber() });
        if (answer.ok && answer.receipt) rememberReceipt(token, answer.receipt);
        return answer;
      }}
    />
  );
}
