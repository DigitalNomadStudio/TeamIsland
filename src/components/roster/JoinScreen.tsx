"use client";

/**
 * What a player sees when they tap a link somebody sent them.
 *
 * The link carries the authority, not the identity. So: a word on what this
 * is, then sign in as yourself, then the season and whatever spot is there for
 * you. It might be one held in your name, one of the ones left on the group link,
 * or a place on standby. `joinView` in game core decides which; the server checks
 * it all again.
 *
 * Everything is live. The number of spots left drops while you are looking at it,
 * because that is what gets people off the fence.
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { User } from "firebase/auth";
import {
  HOURS_TO_PAY,
  MAX_NAME_LENGTH,
  isValidCodeShape,
  joinView,
  normaliseCode,
  timeLeft,
  type Invite,
  type JoinView,
  type Player,
  type Standby,
  formatDollars,
  playerShareCents,
} from "@/modules/game-core";
import { useUser } from "@/lib/firebase/auth";
import { watchInvite, watchMyPlayer, watchMyStandby } from "@/lib/firebase/seasons";
import { firebaseConfigured } from "@/lib/firebase/client";
import { SignInPanel } from "@/components/account/SignInPanel";
import { NotifyButton } from "@/components/account/NotifyButton";
import {
  cannotMakeIt,
  putMeOnStandby,
  takeASpot,
  takeMeOffStandby,
} from "@/app/join/[code]/actions";
import { useNow } from "./useNow";

export function JoinScreen({ code }: { code: string }) {
  const tidyCode = normaliseCode(code);
  const { user, loading } = useUser();

  // Known from the URL and the build, so derived rather than stored.
  const blocked = !firebaseConfigured()
    ? "This build has no database behind it yet."
    : !isValidCodeShape(tidyCode)
      ? "That code is not the right shape. Check the link you were sent."
      : null;

  if (blocked) {
    return (
      <Shell title="This link is a dead end">
        <p className="text-mute">{blocked}</p>
        <Home />
      </Shell>
    );
  }

  if (loading) return <Shell title="One moment">{null}</Shell>;

  // Who are you? No season detail yet, because the rules will not hand it over
  // to somebody who has not signed in.
  if (!user) {
    return (
      <Shell title="You&rsquo;ve been put up for a season">
        <p className="max-w-prose text-mute">
          TeamIsland is a reality-show elimination game for your club, your mates or your
          workmates. Real-world challenges win immunity. The scheming, the alliances and the votes
          happen in the app. Last one standing wins.
        </p>
        <p className="mt-3 max-w-prose text-mute">
          Sign in and we&rsquo;ll show you which season this is, and whether there&rsquo;s a spot.
        </p>
        <div className="mt-8">
          <SignInPanel onDone={() => undefined} />
        </div>
      </Shell>
    );
  }

  // Keyed, so a different link or a different person starts from nothing.
  return <AtTheDoor key={`${tidyCode}-${user.uid}`} code={tidyCode} user={user} />;
}

function AtTheDoor({ code, user }: { code: string; user: User }) {
  const router = useRouter();
  const now = useNow();

  // undefined is "still looking", null is "looked, and there is nothing there".
  const [invite, setInvite] = useState<Invite | null | undefined>(undefined);
  const [group, setGroup] = useState<Invite | null | undefined>(undefined);
  const [me, setMe] = useState<Player | null | undefined>(undefined);
  const [standby, setStandby] = useState<Standby | null | undefined>(undefined);
  const [lost, setLost] = useState(false);

  const [typedName, setTypedName] = useState<string | null>(null);
  const [photoConsent, setPhotoConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const groupCode = invite?.groupCode;
  const seasonId = invite?.seasonId;
  useEffect(() => watchInvite(code, setInvite, () => setLost(true)), [code]);
  useEffect(() => {
    if (!groupCode) return;
    return watchInvite(groupCode, setGroup, () => setLost(true));
  }, [groupCode]);
  useEffect(() => {
    if (!seasonId) return;
    return watchMyPlayer(seasonId, user.uid, setMe, () => setLost(true));
  }, [seasonId, user.uid]);
  useEffect(() => {
    if (!seasonId) return;
    return watchMyStandby(seasonId, user.uid, setStandby, () => setLost(true));
  }, [seasonId, user.uid]);

  if (lost) {
    return (
      <Shell title="Lost the island for a moment">
        <p className="text-mute">Could not reach it. Check your connection and reload.</p>
      </Shell>
    );
  }
  const personal = invite?.kind === "hand-picked" ? invite : null;
  const door = personal ? group : invite;
  if (now === 0 || invite === undefined || (invite && (door === undefined || me === undefined || standby === undefined))) {
    return <Shell title="Finding the island">{null}</Shell>;
  }

  const view = joinView(
    { personal, door: door ?? null, me: me ?? null, standby: standby ?? null, userId: user.uid },
    now,
  );
  const name = typedName ?? (personal?.forName || standby?.displayName || user.displayName || "");
  const ready = name.trim().length >= 2 && !busy;

  const ask = async (question: () => Promise<{ ok: boolean; message: string }>, then?: () => void) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    setDone(null);
    try {
      const answer = await question();
      if (!answer.ok) setProblem(answer.message);
      else if (then) return then();
      else setDone(answer.message);
      setBusy(false);
    } catch {
      setProblem("That did not go through. Have another go.");
      setBusy(false);
    }
  };
  const token = () => user.getIdToken();

  const take = () =>
    ask(
      async () => takeASpot(await token(), code, name, photoConsent),
      // A selfie, for anybody who agreed to photos and nobody else. Then Finn: a new
      // player hears the rules before the lounge, and the guide hands them on to it.
      () => router.push(`/season/${invite?.seasonId}/${photoConsent ? "selfie?from=join" : "guide"}`),
    );

  if (view.kind === "dead-end") {
    return (
      <Shell title={invite?.seasonName || "This link is a dead end"}>
        <p className="max-w-prose text-mute">{view.message}</p>
        <Home />
      </Shell>
    );
  }

  const who = (
    <WhoYouAre
      name={name}
      onName={setTypedName}
      photoConsent={photoConsent}
      onPhotoConsent={setPhotoConsent}
    />
  );
  const said = (
    <>
      {problem && (
        <p role="alert" className="mt-3 text-sm text-fire">
          {problem}
        </p>
      )}
      {done && (
        <p role="status" className="mt-3 text-sm text-leaf">
          {done}
        </p>
      )}
    </>
  );
  const costs = door?.paymentMode === "pay-as-you-play";
  const share = formatDollars(playerShareCents(door?.capacity ?? 0));

  return (
    <Shell title={door?.seasonName || "A season on the island"}>
      {view.kind === "in" ? (
        // While a fresh spot is being taken the row lands before the next screen does.
        busy ? (
          <p className="text-mute">Taking your spot…</p>
        ) : (
          <>
            <p className="max-w-prose text-mute">You&rsquo;re already in this one.</p>
            <Link
              href={`/season/${invite?.seasonId}/departure-lounge`}
              className="mt-6 inline-block rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition hover:bg-gold"
            >
              Go to the departure lounge
            </Link>
          </>
        )
      ) : (
        <>
          <Banner view={view} now={now} capacity={door?.capacity ?? 0} />
          <p className="mt-6 max-w-prose text-mute">
            Real-world challenges, one torch going out at a time. You win immunity by doing the
            challenges, and you survive the vote by being good at the rest of it.
          </p>

          {(view.kind === "held" || view.kind === "open" || view.kind === "offered") && (
            <>
              <p className="mt-3 max-w-prose text-mute">
                {costs
                  ? `It's ${share} to play, and you have ${HOURS_TO_PAY} hours to pay once you take your spot.`
                  : "It's already paid for. All you have to do is turn up."}
                {view.kind === "open" && door?.role === "offsider" && !personal && (
                  <>
                    {" "}
                    <strong className="text-gold">You&rsquo;ll be an offsider.</strong>
                  </>
                )}
              </p>
              {who}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Primary onClick={take} disabled={!ready} plain={view.kind === "held"}>
                  {busy ? "One moment…" : view.kind === "held" ? "I'm in" : "Take my spot"}
                </Primary>
                {view.kind === "held" && (
                  <Quiet disabled={busy} onClick={() => ask(async () => cannotMakeIt(await token(), code))}>
                    Can&rsquo;t make it
                  </Quiet>
                )}
                {view.kind === "offered" && (
                  <Quiet disabled={busy} onClick={() => ask(async () => takeMeOffStandby(await token(), code))}>
                    No thanks
                  </Quiet>
                )}
              </div>
              {said}
            </>
          )}

          {(view.kind === "missed-out" || (view.kind === "not-yet" && view.lapsed)) && (
            <>
              {who}
              <div className="mt-6">
                <Primary
                  disabled={!ready}
                  onClick={() => ask(async () => putMeOnStandby(await token(), code, name, photoConsent))}
                >
                  {busy ? "One moment…" : "Put me on standby"}
                </Primary>
              </div>
              {said}
            </>
          )}

          {view.kind === "not-yet" && !view.lapsed && said}

          {view.kind === "standby" && (
            <>
              <p className="mt-3 max-w-prose text-mute">
                If a spot comes up before the first council, we&rsquo;ll offer it to the next person
                in line. Turn on notifications so you don&rsquo;t miss yours.
              </p>
              <div className="mt-4 max-w-md">
                <NotifyButton uid={user.uid} />
              </div>
              <div className="mt-6">
                <Quiet disabled={busy} onClick={() => ask(async () => takeMeOffStandby(await token(), code))}>
                  Take me off standby
                </Quiet>
              </div>
              {said}
            </>
          )}
        </>
      )}
    </Shell>
  );
}

/** The one thing that matters most right now, big enough to read across a table. */
function Banner({ view, now, capacity }: { view: JoinView; now: number; capacity: number }) {
  const clock = "until" in view && view.until ? timeLeft(view.until, now) : null;

  if (view.kind === "open") {
    return (
      <Panel urgent={view.left <= 3}>
        {view.lapsed && (
          <p className="mb-3 text-sm text-sand-2">
            The spot held for you has gone back in the pool, but you can still grab one.
          </p>
        )}
        <p className="flex items-end gap-3">
          <strong className="text-7xl font-bold leading-none tabular-nums text-gold" aria-live="polite">
            {view.left}
          </strong>
          <span className="pb-1 text-lg text-sand">
            of {capacity} spots left
          </span>
        </p>
        <p className="mt-2 text-sm text-mute">
          First in, best dressed.
          {clock && (
            <>
              {" "}
              The link closes in <strong className="tabular-nums text-sand">{clock}</strong>.
            </>
          )}
        </p>
      </Panel>
    );
  }
  if (view.kind === "held" || view.kind === "offered") {
    return (
      <Panel urgent>
        <p className="text-2xl font-semibold text-sand">
          {view.kind === "held" ? (
            <>{view.name}, there&rsquo;s a spot held for you.</>
          ) : (
            <>A spot has come up, and it&rsquo;s yours if you want it.</>
          )}
        </p>
        {clock && (
          <p className="mt-2 text-mute">
            Yours for another <strong className="tabular-nums text-gold">{clock}</strong>.
          </p>
        )}
      </Panel>
    );
  }
  if (view.kind === "standby") {
    return (
      <Panel>
        <p className="flex items-end gap-3">
          <strong className="text-7xl font-bold leading-none tabular-nums text-gold">{view.place}</strong>
          <span className="pb-1 text-lg text-sand">
            {view.place === 1 ? "You're next in line" : "is your place in line"}
          </span>
        </p>
      </Panel>
    );
  }
  if (view.kind === "missed-out") {
    return (
      <Panel>
        <p className="text-2xl font-semibold text-sand">
          {view.why === "full" ? `All ${capacity} spots are gone.` : "This invite has run out."}
        </p>
        <p className="mt-2 max-w-prose text-mute">
          There&rsquo;s still a chance. Go on standby, and if a spot comes up before the first
          council it&rsquo;s offered to the next person in line.
        </p>
      </Panel>
    );
  }
  if (view.kind === "not-yet") {
    return (
      <Panel>
        <p className="text-2xl font-semibold text-sand">
          {view.opensAt ? (
            <>
              This link opens in <span className="tabular-nums text-gold">{timeLeft(view.opensAt, now)}</span>.
            </>
          ) : view.lapsed ? (
            "The spot held for you has gone back in the pool."
          ) : (
            "This link isn't open yet."
          )}
        </p>
        <p className="mt-2 max-w-prose text-mute">
          {view.lapsed
            ? "Go on standby and you'll be in line before the group link even opens."
            : "Keep this page open. It changes by itself the moment the organiser lets people in."}
        </p>
      </Panel>
    );
  }
  return null;
}

function WhoYouAre({
  name,
  onName,
  photoConsent,
  onPhotoConsent,
}: {
  name: string;
  onName: (name: string) => void;
  photoConsent: boolean;
  onPhotoConsent: (yes: boolean) => void;
}) {
  return (
    <div className="mt-8 max-w-md">
      <label className="block">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-mute">
          The name your group knows you by
        </span>
        <input
          className="w-full rounded-md border border-edge bg-night px-3 py-2 text-sand outline-none focus:border-gold"
          placeholder="Ash Donnelly"
          value={name}
          maxLength={MAX_NAME_LENGTH}
          onChange={(e) => onName(e.target.value)}
        />
      </label>
      <label className="mt-4 flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={photoConsent}
          onChange={(e) => onPhotoConsent(e.target.checked)}
          className="mt-1 h-4 w-4 accent-[#ff7417]"
        />
        <span className="text-sm text-mute">
          My photos can be used inside this game — shown to the other players, judged by
          them, and in the team collage at the end. Never anywhere outside it. Without this
          tick you can still play; the game runs without photo challenges.
        </span>
      </label>
    </div>
  );
}

function Panel({ urgent = false, children }: { urgent?: boolean; children: React.ReactNode }) {
  return (
    <div className={`mt-4 rounded-md border bg-night-2 p-5 ${urgent ? "border-fire" : "border-edge"}`}>
      {children}
    </div>
  );
}

/** `plain` skips the display font, which knocks the apostrophe out of "I'm in". */
function Primary({
  children,
  plain = false,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { plain?: boolean }) {
  return (
    <button
      type="button"
      className={`w-full rounded-md bg-fire px-5 py-3 text-xl text-night transition hover:bg-gold disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto ${
        plain ? "font-bold" : "font-display"
      }`}
      {...rest}
    >
      {children}
    </button>
  );
}

function Quiet({ children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="w-full rounded-md border border-edge px-5 py-3 text-sand transition hover:border-gold disabled:opacity-60 sm:w-auto"
      {...rest}
    >
      {children}
    </button>
  );
}

function Home() {
  return (
    <p className="mt-4 text-mute">
      <Link href="/" className="text-gold underline">
        See what TeamIsland is
      </Link>
    </p>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 lg:px-8">
      <h1 className="text-4xl text-sand sm:text-5xl">{title}</h1>
      <div className="mt-3">{children}</div>
    </div>
  );
}
