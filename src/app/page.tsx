import Link from "next/link";

const STEPS = [
  {
    n: 1,
    title: "Players are invited to the season",
    body:
      "A link goes out to the group. Each player pays their own $5 as they join, or the organiser pays for the season in one go.",
  },
  { n: 2, title: "Challenge drops", body: "Pushed to every phone with a deadline." },
  { n: 3, title: "Players compete", body: "Wherever they are. Photo or video proof, stamped with time and place." },
  { n: 4, title: "Immunity", body: "The top scorer can't be voted out." },
  { n: 5, title: "Scheming", body: "Private chats, alliances, idol hunting." },
  { n: 6, title: "Tribal council", body: "Secret votes, revealed one by one." },
];

function IslandScene() {
  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b1630" />
          <stop offset=".45" stopColor="#b8461c" />
          <stop offset=".7" stopColor="#ffb347" />
        </linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9773a" />
          <stop offset="1" stopColor="#1d1a22" />
        </linearGradient>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#ffd36b" stopOpacity=".9" />
          <stop offset="1" stopColor="#ff7417" stopOpacity="0" />
        </radialGradient>
        <g id="palm">
          <path
            d="M0 0 C 10 -80 30 -160 60 -230"
            stroke="#120d08"
            strokeWidth="14"
            fill="none"
            strokeLinecap="round"
          />
          <g fill="#120d08" transform="translate(60 -230)">
            <path d="M0 0 C-60 -30 -120 -10 -160 30 C-100 0 -50 5 0 0Z" />
            <path d="M0 0 C60 -40 130 -20 170 20 C110 -5 50 0 0 0Z" />
            <path d="M0 0 C-20 -60 -80 -90 -120 -90 C-70 -60 -30 -40 0 0Z" />
            <path d="M0 0 C30 -60 90 -80 130 -70 C80 -50 40 -30 0 0Z" />
            <path d="M0 0 C-10 40 -50 90 -90 110 C-50 70 -25 35 0 0Z" />
          </g>
        </g>
        <g id="torch">
          <circle r="70" cy="-150" fill="url(#glow)" />
          <rect x="-5" y="-130" width="10" height="230" fill="#0d0905" />
          <rect x="-14" y="-140" width="28" height="18" rx="3" fill="#0d0905" />
          <path d="M0 -205 C14 -180 18 -160 0 -142 C-18 -160 -14 -180 0 -205Z" fill="#ffb02e" />
          <path d="M0 -185 C7 -170 8 -158 0 -148 C-8 -158 -7 -170 0 -185Z" fill="#fff1b0" />
        </g>
      </defs>
      <rect width="1600" height="900" fill="url(#sky)" />
      <circle cx="1100" cy="560" r="120" fill="#ffd36b" opacity=".95" />
      <rect y="560" width="1600" height="340" fill="url(#sea)" />
      <path d="M700 600 C 820 470 980 450 1080 520 C1180 470 1320 480 1420 600Z" fill="#241a14" />
      <path d="M820 600 C 900 540 1000 530 1060 560 C1120 535 1220 540 1290 600Z" fill="#17110c" />
      <use href="#palm" transform="translate(980 560) scale(.55)" />
      <use href="#palm" transform="translate(1150 565) scale(.42) scale(-1 1)" />
      <path
        d="M0 900 L0 700 C 260 660 520 680 760 760 C 1000 840 1300 820 1600 760 L1600 900Z"
        fill="#0f0b07"
      />
      <use href="#palm" transform="translate(140 760) scale(1.25)" />
      <use href="#palm" transform="translate(1520 790) scale(1.1) scale(-1 1)" />
      <use href="#torch" transform="translate(220 800)" />
      <use href="#torch" transform="translate(420 830) scale(.96)" />
      <use href="#torch" transform="translate(620 800) scale(.92)" />
      <use href="#torch" transform="translate(1340 830) scale(.88)" />
    </svg>
  );
}

export default function Home() {
  return (
    <main>
      <header className="relative flex min-h-[min(92svh,760px)] items-end">
        <IslandScene />
        {/* Scrim: the sunset is bright enough to swallow the copy without it. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-night via-night/85 to-transparent" />
        <div className="relative w-full px-4 pb-10 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <h1 className="text-[clamp(56px,10vw,124px)] text-sand drop-shadow-[0_4px_0_rgba(0,0,0,0.67)]">
              TeamIsland
            </h1>
            <p className="mt-1 text-[clamp(19px,2.4vw,26px)] text-gold">
              Be the last voted off the Island
            </p>
            <p className="mt-4 max-w-[46ch] text-mute">
              A reality-show elimination game for your club, your mates or your workmates. Real-world
              challenges win immunity. The scheming, the alliances and the votes happen in the app.
            </p>
            <Link
              href="/setup"
              className="mt-6 inline-block rounded-md bg-fire px-6 py-3 font-display text-xl text-night transition hover:bg-gold"
            >
              Set up a season
            </Link>
          </div>
        </div>
      </header>

      <section className="border-t border-edge bg-night-2 px-4 py-12 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-3xl text-gold sm:text-4xl">How a season runs</h2>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((step) => (
              <li key={step.n} className="rounded-md border border-edge bg-night p-4">
                <span className="font-display text-2xl text-fire">{step.n}</span>
                <h3 className="mt-1 font-sans text-base font-bold text-sand">{step.title}</h3>
                <p className="mt-1 text-sm text-mute">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-4 py-12 lg:px-8">
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl text-gold sm:text-4xl">Nobody is truly out</h2>
            <p className="mt-3 max-w-prose text-mute">
              Voted-off players go to Exile Island, keep doing challenges in their own side game, and
              the best one fights their way back. The rest become the jury that picks the winner, so
              nobody spends six weeks on the sidelines.
            </p>
          </div>
          <div>
            <h2 className="text-3xl text-gold sm:text-4xl">Built for your group</h2>
            <p className="mt-3 max-w-prose text-mute">
              Eight weeks of pre-season or eight nights straight. Twenty players or six. Everyone in
              one room for the finale, or everyone on their own phone in four different cities. You
              pick it all at setup and see the whole season before you commit.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-edge px-4 py-6 text-sm text-mute lg:px-8">
        <div className="mx-auto max-w-6xl">TeamIsland · Digital Nomad Studio</div>
      </footer>
    </main>
  );
}
