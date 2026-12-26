"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_INVITE_TIME,
  defaultSetup,
  INVITE_TIMES,
  ISLAND_TIME_ZONE,
  planSeason,
  SEASON_FORMATS,
  formatDollars,
  playerShareCents,
  SEASON_PRICE_CENTS,
  todayISO,
  nextMondayISO,
  summarisePlan,
  type InviteTime,
  type SeasonSetup,
  type PaymentMode,
  type FinaleMode,
  type SeasonFormatId,
  type TribeSplitMode,
} from "@/modules/game-core";
import { ISLANDS } from "@/modules/island";
import { HOSTS } from "@/modules/host";
import { HostAvatar } from "./HostAvatar";
import { HostIntroButton } from "./HostIntroButton";
import { CHALLENGE_PACKS } from "@/modules/challenge-engine";
import { SeasonBreakdown } from "./SeasonBreakdown";
import { CalendarButton, SeasonCalendar } from "./SeasonCalendar";
import { SeasonDrawer } from "./SeasonDrawer";
import { useUser } from "@/lib/firebase/auth";
import { launchSeason, NotConfiguredError } from "@/lib/firebase/seasons";
import { SignInPanel } from "@/components/account/SignInPanel";
import { TEST_SEASON_COMPUTERS, TEST_SEASON_PLAYERS } from "@/modules/test-season";
import { startTestSeason } from "@/app/test-season/actions";
import { StopTestSeasons } from "@/components/test-season/StopTestSeasons";
import { TestSeasonPlayers } from "@/components/test-season/TestSeasonPlayers";
import { TestSeasonReady } from "@/components/test-season/TestSeasonReady";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** What a test season has no use for: Next keeps the time, the tribes are drawn, and nobody pays. */
const NOT_IN_A_TEST = [4, 8, 9];

/**
 * "Monday 7 December". Locale *and* timezone are pinned so the server and the
 * browser agree — a date-only string is midnight UTC, and formatted in the
 * reader's own timezone it lands on the day before for anybody west of it.
 */
function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: ISLAND_TIME_ZONE,
  });
}

const TRIBE_SPLITS: { id: TribeSplitMode; name: string; blurb: string }[] = [
  {
    id: "shell-dig",
    name: "Shell Dig",
    blurb: "Everybody digs on the beach for the shell with their bandana in it. The tribes come out even, and nobody is picked last.",
  },
  {
    id: "by-challenge",
    name: "By challenge",
    blurb:
      "A quick first challenge will determine the two tribe captains, and they will then pick their teams. Most drama.",
  },
  {
    id: "convener",
    name: "Convener picks",
    blurb: "You put the teams together yourself before the season starts.",
  },
  { id: "random", name: "Random", blurb: "Straight draw. Fast and nobody can argue." },
  {
    id: "ai-balanced",
    name: "AI-balanced",
    blurb: "Spreads skill and experience evenly, so neither tribe is stacked.",
  },
];

function Section({
  step,
  title,
  blurb,
  children,
}: {
  step: number;
  title: string;
  blurb?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-edge py-6 first:pt-0 last:border-0">
      <h2 className="flex items-baseline gap-3 text-xl text-gold">
        <span className="font-sans text-xs font-bold text-mute">{String(step).padStart(2, "0")}</span>
        {title}
      </h2>
      {blurb && <p className="mt-1 max-w-prose text-sm text-mute">{blurb}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Card({
  selected,
  disabled,
  onClick,
  title,
  blurb,
  meta,
  avatar,
}: {
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  title: string;
  blurb?: string;
  meta?: string;
  avatar?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={`rounded-md border p-3 text-left transition ${
        selected ? "border-gold bg-night-2" : "border-edge bg-night hover:border-mute"
      } ${disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
    >
      <div className="flex items-start gap-3">
        {avatar}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold text-sand">{title}</span>
            {meta && <span className="shrink-0 text-[11px] uppercase tracking-wide text-mute">{meta}</span>}
          </div>
          {blurb && <p className="mt-1 text-[13px] leading-snug text-mute">{blurb}</p>}
        </div>
      </div>
    </button>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-mute">{children}</span>;
}

const inputClass =
  "w-full rounded-md border border-edge bg-night px-3 py-2 text-sand outline-none focus:border-gold";

export function SetupWizard() {
  const router = useRouter();
  const { user } = useUser();
  const [setup, setSetup] = useState<SeasonSetup>(() => defaultSetup());
  const [calendar, setCalendar] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  // A test season is the standard season, mostly played by the computer.
  const [test, setTest] = useState(false);
  const [computers, setComputers] = useState(TEST_SEASON_COMPUTERS);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [photos, setPhotos] = useState(true);
  const [made, setMade] = useState<{ seasonId: string; link: string } | null>(null);
  const myName = typedName ?? user?.displayName ?? "";
  /** Sections count up with no gaps, whichever are showing. */
  const at = (step: number) => (test ? step - NOT_IN_A_TEST.filter((n) => n < step).length : step);
  const set = (patch: Partial<SeasonSetup>) => setSetup((s) => ({ ...s, ...patch }));

  const plan = useMemo(() => planSeason(setup), [setup]);
  const datesProvisional = !setup.startDate;
  const firstCouncilAt = plan.periods[0]?.council?.at;
  const firstChallengeAt = plan.periods[0]?.challenges[0]?.opensAt;
  const price = test ? "Free" : formatDollars(SEASON_PRICE_CENTS);
  const share = formatDollars(playerShareCents(setup.playerCount));
  const paymentLine = test
    ? "A test season is free, and nobody is asked for money."
    : setup.paymentMode === "one-payment"
      ? `One payment covers all ${setup.playerCount} players.`
      : `Split ${setup.playerCount} ways, ${share} each. Every invite carries its own payment link.`;

  // What is still missing before this can go out to people.
  const blockers: string[] = [];
  if (!setup.name.trim()) blockers.push("a name");
  if (!test && !setup.startDate) blockers.push("a start date");
  if (test && user && myName.trim().length < 2) blockers.push("your name in the game");
  if (setup.packIds.length === 0) blockers.push("at least one challenge pack");

  /**
   * Launch. Reads the clock and writes to the database, which is exactly why
   * it lives in a handler and not in the render path.
   */
  const launch = async () => {
    if (blockers.length > 0 || launching || !user) return;
    setLaunching(true);
    setLaunchError(null);
    try {
      if (test) {
        const answer = await startTestSeason(await user.getIdToken(), {
          name: myName,
          photoConsent: photos,
          startDate: nextMondayISO(),
          setup,
          computers,
        });
        if (answer.ok && answer.seasonId && answer.code) {
          setMade({ seasonId: answer.seasonId, link: `${window.location.origin}/join/${answer.code}` });
          window.scrollTo(0, 0);
        } else {
          setLaunchError(answer.message ?? "That did not go through. Try again.");
          setLaunching(false);
        }
        return;
      }
      const { season } = await launchSeason(setup, user.uid);
      router.push(`/season/${season.id}/roster`);
    } catch (err) {
      console.error("Launch failed", err);
      setLaunchError(
        err instanceof NotConfiguredError
          ? "This build has no database behind it yet, so the season cannot be saved."
          : "That did not save. Check your connection and have another go.",
      );
      setLaunching(false);
    }
  };

  const togglePack = (id: string) =>
    set({
      packIds: setup.packIds.includes(id)
        ? setup.packIds.filter((p) => p !== id)
        : [...setup.packIds, id],
    });

  if (made) return <TestSeasonReady seasonId={made.seasonId} link={made.link} people={setup.playerCount - computers - 1} />;

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:px-8">
      <div>
        <header className="mb-2">
          <h1 className="text-4xl text-sand sm:text-5xl">Set up a season</h1>
          <p className="mt-2 max-w-prose text-mute">{summarisePlan(plan)}</p>
        </header>

        {/*
          Decision (6 Dec 2026): say what the job is before somebody takes it
          on, not after. A season organiser who thinks they have to run the
          whole show will not volunteer, and one who thinks they can steer it
          will be disappointed. Both are fixed by saying it here.
        */}
        <section className="mb-8 rounded-md border border-edge bg-night-2 p-4">
          <h2 className="text-xl text-gold">What you are taking on</h2>
          <p className="mt-1 max-w-prose text-sm text-mute">
            You set the season up here, and then you look after the people in it: who is in, who
            is out, who has paid, and who helps you. You can bring in up to two offsiders to share
            that.
          </p>
          <p className="mt-2 max-w-prose text-sm text-mute">
            The rest is not yours and cannot be. The host drops the challenges, runs tribal
            council and counts the votes. You cannot read the votes, you cannot read anybody&rsquo;s
            private chats, and you have no extra say at council. That is what lets you take a spot
            and play the season yourself without anybody wondering.
          </p>
        </section>

        <Section step={at(1)} title="Name it">
          <input
            className={inputClass}
            placeholder="Our 2028 season"
            value={setup.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </Section>

        <Section
          step={at(2)}
          title="Season format"
          blurb="How long it runs and how often challenges drop. Pick a preset or set your own."
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(SEASON_FORMATS) as SeasonFormatId[]).map((id) => {
              const f = SEASON_FORMATS[id];
              return (
                <Card
                  key={id}
                  selected={!test && setup.formatId === id}
                  onClick={() => {
                    setTest(false);
                    set({ formatId: id });
                  }}
                  title={f.name}
                  blurb={f.tagline}
                  meta={id === "custom" ? "your call" : `${f.periods} ${f.unit}s`}
                />
              );
            })}
            <Card
              selected={test}
              onClick={() => {
                if (test) return;
                setTest(true);
                setComputers(TEST_SEASON_COMPUTERS);
                set({ formatId: "classic", playerCount: TEST_SEASON_PLAYERS });
              }}
              title="Test season"
              blurb="The six-week season in an afternoon. The computer plays most of the spots, and you press Next to move it on."
              meta="free"
            />
          </div>

          {!test && setup.formatId === "custom" && (
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label>
                <Label>How many</Label>
                <input
                  type="number"
                  min={2}
                  max={26}
                  className={inputClass}
                  value={setup.customPeriods ?? SEASON_FORMATS.custom.periods}
                  onChange={(e) => set({ customPeriods: Number(e.target.value) })}
                />
              </label>
              <label>
                <Label>Weeks or nights</Label>
                <select
                  className={inputClass}
                  value={setup.customUnit ?? "week"}
                  onChange={(e) => set({ customUnit: e.target.value as "week" | "night" })}
                >
                  <option value="week">Weeks</option>
                  <option value="night">Nights</option>
                </select>
              </label>
              <label>
                <Label>Quick-fires</Label>
                <select
                  className={inputClass}
                  value={String(setup.customQuickFires ?? true)}
                  onChange={(e) => set({ customQuickFires: e.target.value === "true" })}
                >
                  <option value="true">On</option>
                  <option value="false">Off</option>
                </select>
              </label>
            </div>
          )}
          <CalendarButton onClick={() => setCalendar(true)} className="mt-4" />
        </Section>

        <Section
          step={at(3)}
          title="Players"
          blurb="Everyone bar the finalists has to be voted off, so the player count decides how many torches go out a night."
        >
          {test && (
            <TestSeasonPlayers
              players={setup.playerCount}
              computers={computers}
              onChange={(size) => {
                set({ playerCount: size.players });
                setComputers(size.computers);
              }}
              name={myName}
              onName={setTypedName}
              photos={photos}
              onPhotos={setPhotos}
            />
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            {!test && (
              <label>
                <Label>How many players</Label>
                <input
                  type="number"
                  min={4}
                  max={60}
                  className={inputClass}
                  value={setup.playerCount}
                  onChange={(e) => set({ playerCount: Number(e.target.value) })}
                />
              </label>
            )}
            <label>
              <Label>Finalists</Label>
              <select
                className={inputClass}
                value={setup.finalistCount}
                onChange={(e) => set({ finalistCount: Number(e.target.value) as 2 | 3 })}
              >
                <option value={2}>Last 2 standing</option>
                <option value={3}>Last 3 standing</option>
              </select>
            </label>
            <label>
              <Label>Exile returns</Label>
              <select
                className={inputClass}
                value={setup.exileReturns}
                onChange={(e) => set({ exileReturns: Number(e.target.value) })}
              >
                <option value={0}>Nobody comes back</option>
                <option value={1}>One returns</option>
                <option value={2}>Two return</option>
              </select>
            </label>
          </div>
          {!test && <label className="mt-4 block sm:max-w-xs">
            <Label>How long an invite lasts</Label>
            <select
              className={inputClass}
              value={setup.inviteTime ?? DEFAULT_INVITE_TIME}
              onChange={(e) => set({ inviteTime: e.target.value as InviteTime })}
            >
              {INVITE_TIMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[13px] text-mute">
              After that the spot goes back in the pool. You can add time, or change this, once you launch.
            </span>
          </label>}
        </Section>

        {!test && (
          <Section
            step={at(4)}
            title="When"
            blurb="Two different dates, and people mix them up. The first day is when the season opens. Council night is the weekday a torch goes out, every week from then on."
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <label>
                <Label>First day</Label>
                <input
                  type="date"
                  className={inputClass}
                  value={setup.startDate}
                  onChange={(e) => set({ startDate: e.target.value })}
                />
                {/* Reading the clock during render would make this page unprerenderable,
                    so the date arrives from a click rather than a default. */}
                <span className="mt-1 flex gap-2 text-xs">
                  <button
                    type="button"
                    className="text-gold underline-offset-2 hover:underline"
                    onClick={() => set({ startDate: todayISO() })}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    className="text-gold underline-offset-2 hover:underline"
                    onClick={() => set({ startDate: nextMondayISO() })}
                  >
                    Next Monday
                  </button>
                </span>
              </label>
              <label>
                <Label>Council night</Label>
                <select
                  className={inputClass}
                  disabled={plan.unit === "night"}
                  value={setup.councilDay}
                  onChange={(e) => set({ councilDay: Number(e.target.value) })}
                >
                  {DAYS.map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <Label>Council time</Label>
                <input
                  type="time"
                  className={inputClass}
                  value={setup.councilTime}
                  onChange={(e) => set({ councilTime: e.target.value })}
                />
              </label>
            </div>
            {plan.unit === "night" && (
              <p className="mt-2 text-[13px] text-mute">A nightly season councils every night, so the day picker is off.</p>
            )}
            {/* The organiser never saw a single real date before this, which is why
                nobody could tell what "first day" meant. Say it back to them. */}
            {!datesProvisional && firstCouncilAt && firstChallengeAt && (
              <p className="mt-3 max-w-prose text-[13px] text-sand-2">
                So: the season opens <strong className="text-sand">{longDate(`${setup.startDate}T12:00:00`)}</strong>{" "}
                and the first challenge starts on{" "}
                <strong className="text-sand">{longDate(firstChallengeAt)}</strong>. The first torch goes out at council on{" "}
                <strong className="text-sand">{longDate(firstCouncilAt)}</strong>.
              </p>
            )}
          </Section>
        )}

        <Section step={at(5)} title="Island" blurb="Artwork, music, challenges and twists. More islands land after the pilot.">
          <div className="grid gap-2 sm:grid-cols-2">
            {ISLANDS.map((island) => (
              <Card
                key={island.id}
                selected={setup.islandId === island.id}
                disabled={!island.available}
                onClick={() => set({ islandId: island.id })}
                title={island.name}
                blurb={`${island.feel}. Twist: ${island.twist.name} — ${island.twist.effect.toLowerCase()}.`}
                meta={island.available ? undefined : "soon"}
              />
            ))}
          </div>
        </Section>

        <Section step={at(6)} title="Host" blurb="Announces the challenges, scores what it can, and runs tribal council. Two to pick from; they run the same game very differently. Tap listen to hear each one introduce themselves.">
          <div className="grid gap-2 sm:grid-cols-2">
            {HOSTS.map((host) => (
              // The listen button sits over the card, not in it: a button cannot hold a button.
              <div key={host.id} className="relative grid">
                <Card
                  selected={setup.hostId === host.id}
                  disabled={!host.available}
                  onClick={() => set({ hostId: host.id })}
                  title={host.name}
                  blurb={`"${host.catchphrase}"`}
                  meta={host.available ? undefined : "soon"}
                  avatar={<HostAvatar hostId={host.id} name={host.name} />}
                />
                <div className="absolute top-3 right-3">
                  <HostIntroButton name={host.name} src={host.introAudio} />
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section step={at(7)} title="Challenge packs" blurb="Your challenges are drawn from the packs you tick, on top of the island's own. Tick more than one to widen the mix: a club that also wants challenges away from the ground can take both. All of them are written in-house.">
          <div className="grid gap-2 sm:grid-cols-2">
            {CHALLENGE_PACKS.map((pack) => (
              <Card
                key={pack.id}
                selected={setup.packIds.includes(pack.id)}
                disabled={!pack.available}
                onClick={() => togglePack(pack.id)}
                title={pack.name}
                blurb={`${pack.audience}. ${pack.style}.`}
                meta={pack.available ? undefined : pack.needsSafetyReview ? "safety review" : "soon"}
              />
            ))}
          </div>
          {/* A new tab, because what they've filled in here is only kept on this page. */}
          <a
            href="/try"
            target="_blank"
            rel="noopener"
            className="mt-4 flex min-h-12 items-center justify-center rounded-full border-2 border-gold px-5 text-center font-semibold text-gold"
          >
            Try the challenges yourself
          </a>
          <p className="mt-2 text-center text-sm text-mute">Opens in a new tab, so nothing you&apos;ve filled in here is lost.</p>
        </Section>

        {!test && (
          <Section
            step={at(8)}
            title="Tribe split"
            blurb="How do we split the players into their initial teams?"
          >
            <div className="grid gap-2 sm:grid-cols-2">
              {TRIBE_SPLITS.map((mode) => (
                <Card
                  key={mode.id}
                  selected={setup.tribeSplit === mode.id}
                  onClick={() => set({ tribeSplit: mode.id })}
                  title={mode.name}
                  blurb={mode.blurb}
                />
              ))}
            </div>
          </Section>
        )}

        {!test && (
          <Section step={at(9)} title="Who pays" blurb={`${price} for the season, however many play and whoever pays. Every season is charged separately. No refunds once it starts.`}>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  {
                    id: "pay-as-you-play",
                    name: "Pay as you play",
                    blurb: `The ${price} is split between the players, ${share} each. Every invite carries a payment link.`,
                  },
                  {
                    id: "one-payment",
                    name: "One payment for the season",
                    blurb: `The organiser pays the ${price} in one go, and nobody else is asked for money.`,
                  },
                ] as { id: PaymentMode; name: string; blurb: string }[]
              ).map((mode) => (
                <Card
                  key={mode.id}
                  selected={setup.paymentMode === mode.id}
                  onClick={() => set({ paymentMode: mode.id })}
                  title={mode.name}
                  blurb={mode.blurb}
                />
              ))}
            </div>
          </Section>
        )}

        <Section
          step={at(10)}
          title="The finale"
          blurb="On the weekend after the last council, so everybody can get together. In person or on everybody's own phone, it is run from the app either way."
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                {
                  id: "in-person",
                  name: "In person",
                  blurb: "Get together somewhere, like the club or a restaurant, for the jury vote and the winner.",
                },
                { id: "remote", name: "Fully remote", blurb: "Everyone on their own phone. For groups spread across cities." },
              ] as { id: FinaleMode; name: string; blurb: string }[]
            ).map((mode) => (
              <Card
                key={mode.id}
                selected={setup.finaleMode === mode.id}
                onClick={() => set({ finaleMode: mode.id })}
                title={mode.name}
                blurb={mode.blurb}
              />
            ))}
          </div>
          {!datesProvisional && plan.finaleAt && (
            <p className="mt-3 text-[13px] text-sand-2">
              The finale is on <strong className="text-sand">{longDate(plan.finaleAt)}</strong>.
            </p>
          )}
        </Section>

        <Section step={at(11)} title="The prize" blurb="It has to matter. Cash, a voucher, skipping a recovery session, the captain's armband.">
          <input
            className={inputClass}
            placeholder="A $500 voucher and the captain's armband for round one"
            value={setup.prize}
            onChange={(e) => set({ prize: e.target.value })}
          />
        </Section>

        <Section
          step={at(12)}
          title="Sponsor"
          blurb="Optional. A business backing the season. Their name rides along on the winner screen and the team collage."
        >
          <input
            className={inputClass}
            placeholder="Mayfield West Kebabs"
            value={setup.sponsor}
            onChange={(e) => set({ sponsor: e.target.value })}
          />
        </Section>

        <div className="pb-20 pt-6 lg:pb-6">
          {!user && blockers.length === 0 && (
            <div className="mb-6 rounded-md border border-edge bg-night-2 p-4">
              <h2 className="text-xl text-gold">Sign in to launch it</h2>
              <p className="mt-1 max-w-prose text-sm text-mute">
                The season belongs to your account, not this browser. Sign in and it is still yours
                on your phone, and after you clear your history.
              </p>
              <div className="mt-4">
                <SignInPanel onDone={() => undefined} />
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={launch}
            disabled={blockers.length > 0 || launching || !user}
            className={`w-full rounded-md bg-fire px-5 py-3 font-display text-xl text-night transition sm:w-auto ${
              blockers.length > 0 || launching || !user
                ? "cursor-not-allowed opacity-60"
                : "cursor-pointer hover:bg-gold"
            }`}
          >
            {launching ? "Launching…" : test ? "Launch a test season" : "Launch and start inviting"}
          </button>
          {blockers.length > 0 ? (
            <p className="mt-2 text-sm text-sand-2">
              Still needs {blockers.join(", ").replace(/, ([^,]*)$/, " and $1")}.
            </p>
          ) : (
            <p className="mt-2 text-sm text-mute">
              {test
                ? "This makes the season and gives you a link to send to whoever is playing it with you."
                : "This creates the season. Next you ask the people you want first, then open it up to everybody else. Nobody is charged until they take a spot."}
            </p>
          )}
          {launchError && (
            <p role="alert" className="mt-2 text-sm text-fire">
              {launchError}
            </p>
          )}
          {test && user && <StopTestSeasons user={user} />}
        </div>
      </div>

      <aside className="hidden lg:sticky lg:top-6 lg:block lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto">
        <SeasonBreakdown
          plan={plan}
          price={price}
          paymentLine={paymentLine}
          datesProvisional={datesProvisional}
          name={setup.name}
          sponsor={setup.sponsor}
          onCalendar={() => setCalendar(true)}
        />
      </aside>

      <SeasonDrawer
        plan={plan}
        price={price}
        paymentLine={paymentLine}
        datesProvisional={datesProvisional}
        name={setup.name}
        sponsor={setup.sponsor}
        onCalendar={() => setCalendar(true)}
      />

      {calendar && (
        <SeasonCalendar
          plan={plan}
          startDate={setup.startDate}
          name={setup.name}
          sponsor={setup.sponsor}
          onClose={() => setCalendar(false)}
        />
      )}

      {/* The glance version, always in view on a phone. The drawer has the detail. */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-edge bg-night-2/95 px-4 py-2 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-mute">
            <strong className="text-gold">{plan.totals.periods}</strong>{" "}
            {plan.unit === "week" ? "weeks" : "nights"} ·{" "}
            <strong className="text-gold">{plan.totals.challenges}</strong> challenges ·{" "}
            <strong className="text-gold">{plan.totals.eliminations}</strong> out
          </span>
          <span className="font-display text-xl text-fire">
            {price}
          </span>
        </div>
        {plan.warnings.length > 0 && (
          <p className="mt-1 truncate text-xs text-sand-2">{plan.warnings[0]}</p>
        )}
      </div>
    </div>
  );
}
