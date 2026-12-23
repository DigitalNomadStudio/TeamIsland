"use client";

/**
 * Camp: where a player lands and comes back to. What is on now is at the top, and
 * whatever is waiting on them is the biggest thing on the screen. The three big buttons
 * are always in the same place, so the way to the tribe, the challenge and council never
 * has to be looked for.
 *
 * This screen decides nothing. The server sends what this one player may know.
 */
import Link from "next/link";
import { ISLAND_TIME_ZONE, timeLeft } from "@/modules/game-core";
import type { CampCard, CampNews, CampNext, CampTribe, CampView } from "@/modules/camp";
import { useUser } from "@/lib/firebase/auth";
import { KindBadge, whoAgainst } from "@/components/challenge/KindBadge";
import { kindWords } from "@/components/challenge/kindWords";
import { CampScene } from "./CampScene";
import { Fireside } from "./Fireside";
import { useCamp } from "./useCamp";
import { useCampChat } from "./useCampChat";

type Badge = NonNullable<CampCard["badge"]>;
const badgeOf = (b: Badge) => whoAgainst(b.kind, b.perTribe);
const badgeWords = (b: Badge) => kindWords(b.kind as Parameters<typeof kindWords>[0], b.perTribe);

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ISLAND_TIME_ZONE,
  });
}

export function CampScreen({ seasonId }: { seasonId: string }) {
  const { user, loading, configured } = useUser();
  const { view, refused, offline, now } = useCamp(user, seasonId);
  const chat = useCampChat(user, seasonId);
  const base = `/season/${seasonId}`;

  if (!configured) return <Plain title="No database behind this build" />;
  if (!loading && (!user || refused)) {
    return (
      <Plain title={user ? "You're not in this one" : "Sign in first"}>
        <Link href="/seasons" className="text-gold underline">
          My seasons
        </Link>
      </Plain>
    );
  }
  if (!view) return <Plain title="One moment">{offline ? "No signal. Trying again." : null}</Plain>;

  const mine = view.tribes.find((t) => t.mine);
  const [first, ...rest] = view.cards;
  const running = view.stage === "running";
  return (
    <div className="mx-auto max-w-5xl pb-10">
      <header className="relative flex h-44 items-start overflow-hidden sm:h-60 lg:h-72 lg:rounded-b-3xl">
        <CampScene colour={mine?.colour ?? "#ffc142"} lit={mine?.in.length ?? 0} out={mine?.out.length ?? 0} />
        <div className="relative w-full bg-gradient-to-b from-night/80 to-transparent px-4 pt-4 pb-8 lg:px-8">
          <p className="text-xs font-semibold tracking-wide text-sand uppercase">
            {[view.period, view.seasonName].filter(Boolean).join(" · ")}
          </p>
          <h1 className="text-4xl text-sand sm:text-5xl">
            {view.side === "exile" ? "Exile Island" : view.side === "jury" ? "Jury camp" : mine ? `${mine.name} camp` : "Camp"}
          </h1>
        </div>
      </header>

      {/* Said once when it changes. The cards themselves tick every second. */}
      <p role="status" className="sr-only">
        {first?.yourTurn ? `${first.kicker}: ${first.title}` : ""}
      </p>

      <div className="mt-4 grid gap-4 px-4 md:grid-cols-[3fr_2fr] md:items-start lg:px-8">
        <div className="space-y-4">
          {first ? (
            <BigCard key={first.id} card={first} base={base} now={now} />
          ) : (
            <Quiet next={view.next[0]} now={now} />
          )}
          {rest.map((c) => (
            <SmallCard key={c.id} card={c} base={base} now={now} />
          ))}
          {running ? <Buttons view={view} base={base} chat={chat} /> : null}
          {view.fire && user ? (
            <Fireside key={view.fire.roomId} seasonId={seasonId} user={user} fire={view.fire} unread={chat.homeUnread} />
          ) : null}
        </div>
        <div className="space-y-4">
          {view.news.length > 0 ? <News news={view.news} base={base} /> : null}
          {view.next.length > 0 ? <ComingUp next={view.next} now={now} /> : null}
          {view.tribes.length > 0 ? <StillIn tribes={view.tribes} meId={user?.uid} /> : null}
          {running ? (
            <nav aria-label="Around the island" className="flex flex-wrap gap-2">
              <Pill href={`${base}/chats`}>All chats{chat.others > 0 ? ` · ${chat.others} new` : ""}</Pill>
              {view.exileOpen ? <Pill href={`${base}/exile`}>Exile Island</Pill> : null}
              <Pill href={`${base}/bunker`}>The bunker</Pill>
            </nav>
          ) : null}
        </div>
      </div>
      {offline ? <p className="mt-4 px-4 text-sm text-fire lg:px-8">No signal. This may be a little behind.</p> : null}
    </div>
  );
}

function Countdown({ until, now, className }: { until: NonNullable<CampCard["until"]>; now: number; className?: string }) {
  if (now === 0) return null;
  if (Date.parse(until.at) <= now) return <p className={className}>Any moment now</p>;
  return (
    <p className={className}>
      <strong className="text-gold tabular-nums">{timeLeft(until.at, now)}</strong> {until.words}
    </p>
  );
}

function BigCard({ card, base, now }: { card: CampCard; base: string; now: number }) {
  return (
    <section
      className={`rounded-3xl border-2 bg-night-2 p-5 sm:p-6 ${card.yourTurn ? "camp-call border-fire" : "border-edge"}`}
    >
      <div className="flex items-center gap-4">
        {card.badge ? <KindBadge who={badgeOf(card.badge)} className="h-16! w-24!" /> : null}
        <div>
          <p className={`text-sm font-semibold tracking-wide uppercase ${card.yourTurn ? "text-fire" : "text-gold"}`}>
            {card.kicker}
          </p>
          {card.badge ? <p className="text-mute">{badgeWords(card.badge)}</p> : null}
        </div>
      </div>
      <h2 className="mt-3 text-4xl text-sand">{card.title}</h2>
      {card.body ? <p className="mt-2 text-txt">{card.body}</p> : null}
      {card.until ? <Countdown until={card.until} now={now} className="mt-3 text-mute" /> : null}
      <Link
        href={`${base}${card.path}`}
        className={`press mt-4 block rounded-full px-5 py-4 text-center font-display text-2xl ${
          card.yourTurn ? "bg-fire text-night hover:bg-gold" : "border border-gold text-gold"
        }`}
      >
        {card.button}
      </Link>
    </section>
  );
}

function SmallCard({ card, base, now }: { card: CampCard; base: string; now: number }) {
  return (
    <Link
      href={`${base}${card.path}`}
      className={`flex items-center gap-4 rounded-2xl border bg-night-2 p-4 hover:border-gold ${
        card.yourTurn ? "border-fire" : "border-edge"
      }`}
    >
      {card.badge ? <KindBadge who={badgeOf(card.badge)} /> : null}
      <span className="min-w-0 flex-1">
        <span className={`block text-sm ${card.yourTurn ? "font-semibold text-fire" : "text-mute"}`}>{card.kicker}</span>
        <span className="block font-display text-2xl leading-tight text-sand">{card.title}</span>
        {card.until ? <Countdown until={card.until} now={now} className="text-sm text-mute" /> : null}
      </span>
      <span aria-hidden className="text-2xl text-gold">
        ›
      </span>
    </Link>
  );
}

/** Nothing on. The next thing takes the big spot, so there is always something to look forward to. */
function Quiet({ next, now }: { next?: CampNext; now: number }) {
  return (
    <section className="rounded-3xl border-2 border-edge bg-night-2 px-5 py-4">
      <h2 className="text-3xl text-sand">Quiet at camp</h2>
      {next ? (
        <p className="mt-1 text-lg text-txt">
          {next.words}
          {next.at && now > 0 && Date.parse(next.at) > now ? (
            <>
              {" in "}
              <strong className="text-gold tabular-nums">{timeLeft(next.at, now)}</strong>
            </>
          ) : (
            " is next"
          )}
          .
        </p>
      ) : null}
    </section>
  );
}

function Buttons({ view, base, chat }: { view: CampView; base: string; chat: ReturnType<typeof useCampChat> }) {
  const challenge = view.cards.find((c) => c.badge);
  const council = view.cards.find((c) => c.id === "council");
  const nextCouncil = view.next.find((n) => /council/i.test(n.words))?.at;
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-AU", { weekday: "long", timeZone: ISLAND_TIME_ZONE });
  return (
    <nav aria-label="Camp" className="grid grid-cols-3 gap-3">
      <Big
        href={chat.home ? `${base}/chats/${encodeURIComponent(chat.home.roomId)}` : `${base}/chats`}
        label={view.side === "jury" ? "Jury chat" : "Tribe chat"}
        note={chat.homeUnread ? "New messages" : "Nothing new"}
        hot={chat.homeUnread}
      >
        <path d="M8 10h32v22H22l-9 8v-8H8z" />
        <path d="M16 18h16M16 24h10" />
      </Big>
      <Big
        href={challenge ? `${base}${challenge.path}` : `${base}/challenges`}
        label="Challenge"
        note={challenge ? (challenge.yourTurn ? "Your turn" : "On now") : "Past results"}
        hot={!!challenge?.yourTurn}
      >
        <path d="M24 6c8 9 11 14 11 20a11 11 0 0 1-22 0c0-6 3-11 11-20z" />
        <path d="M24 20c4 4 5 6 5 9a5 5 0 0 1-10 0c0-3 1-5 5-9z" />
      </Big>
      <Big
        href={`${base}/council`}
        label="Council"
        note={council ? (council.yourTurn ? "Your turn" : "On now") : nextCouncil ? day(nextCouncil) : "Not yet"}
        hot={!!council?.yourTurn}
      >
        <path d="M10 22h28v18H10z" />
        <path d="M18 22h12M20 16l10-8 4 6-8 8" />
      </Big>
    </nav>
  );
}

function Big({
  href,
  label,
  note,
  hot,
  children,
}: {
  href: string;
  label: string;
  note: string;
  hot: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`press relative flex min-h-32 flex-col items-center justify-center rounded-2xl border-2 bg-night-2 px-1 py-4 text-center hover:border-gold ${
        hot ? "border-fire" : "border-edge"
      }`}
    >
      {hot ? <span className="absolute top-3 right-3 size-3 rounded-full bg-fire" aria-hidden /> : null}
      <svg
        viewBox="0 0 48 48"
        className={`size-11 ${hot ? "text-fire" : "text-gold"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden
      >
        {children}
      </svg>
      <span className="mt-2 font-display text-lg leading-none text-sand sm:text-xl">{label}</span>
      <span className={`mt-1 text-xs sm:text-sm ${hot ? "font-semibold text-fire" : "text-mute"}`}>{note}</span>
    </Link>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-edge bg-night-2 p-4">
      <h2 className="text-2xl text-gold">{title}</h2>
      {children}
    </section>
  );
}

function News({ news, base }: { news: CampNews[]; base: string }) {
  return (
    <Panel title="Latest news">
      <ul className="mt-2 divide-y divide-edge">
        {news.map((n) => (
          <li key={n.id}>
            <Link href={`${base}${n.path}`} className="block py-3 hover:text-gold">
              <span className="block text-lg leading-snug font-semibold text-sand">{n.headline}</span>
              {n.body ? <span className="mt-0.5 block text-sm text-mute">{n.body}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function ComingUp({ next, now }: { next: CampNext[]; now: number }) {
  return (
    <Panel title="Coming up">
      <ol className="mt-3 space-y-3">
        {next.map((n) => (
          <li key={`${n.words}${n.at}`} className="flex items-center gap-3">
            {n.badge ? (
              <KindBadge who={badgeOf(n.badge)} />
            ) : (
              <span className="flex h-11 w-16 shrink-0 items-center justify-center rounded-lg bg-edge" aria-hidden>
                <span className="flame h-7 w-5" />
              </span>
            )}
            <span>
              <span className="block text-sand">{n.words}</span>
              <span className="block text-sm text-mute">
                {n.at ? when(n.at) : "When the last torch has gone out"}
              </span>
              {n.at && now > 0 && Date.parse(n.at) > now ? (
                <span className="block text-sm text-mute tabular-nums">in {timeLeft(n.at, now)}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function StillIn({ tribes, meId }: { tribes: CampTribe[]; meId?: string }) {
  return (
    <Panel title="Still in">
      {tribes.map((t) => (
        <div key={t.id} className="mt-3">
          <h3 className="flex items-center gap-2 font-sans font-semibold text-sand">
            <span className="h-4 w-1.5 rounded-full" style={{ backgroundColor: t.colour }} aria-hidden />
            {t.name} · {t.in.length}
          </h3>
          <ul className="mt-2 flex flex-wrap gap-1.5 text-sm">
            {t.in.map((p) => (
              <li
                key={p.id}
                className={`rounded-full border px-3 py-1 ${p.id === meId ? "font-semibold text-gold" : "text-sand"}`}
                style={{ borderColor: t.colour }}
              >
                {p.id === meId ? "You" : p.name}
              </li>
            ))}
          </ul>
          {t.out.length > 0 ? (
            <p className="mt-2 text-sm text-mute">
              {t.out.length === 1 ? "Torch" : "Torches"} out: {t.out.map((p) => (p.id === meId ? "you" : p.name)).join(", ")}
            </p>
          ) : null}
        </div>
      ))}
    </Panel>
  );
}

function Pill({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="rounded-full border border-edge px-4 py-2.5 text-sand hover:border-gold">
      {children}
    </Link>
  );
}

function Plain({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 lg:px-8">
      <h1 className="text-4xl text-sand sm:text-5xl">{title}</h1>
      <div className="mt-3 text-mute">{children}</div>
    </div>
  );
}
