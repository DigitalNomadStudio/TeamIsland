import type { ReactNode } from "react";
import Link from "next/link";

/** One thing to do from the chats: a small picture, what it does, and a dot when there is something new. */
export function Choice({
  icon,
  title,
  line,
  unread,
  href,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  line: string;
  unread?: boolean;
  href?: string;
  onClick?: () => void;
}) {
  const look =
    "flex w-full items-center gap-4 rounded-2xl border border-edge bg-night-2 px-4 py-4 text-left transition hover:border-gold";
  const inside = (
    <>
      <span aria-hidden className="shrink-0">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg leading-snug text-sand">{title}</span>
        <span className="block text-sm leading-snug text-mute">{line}</span>
      </span>
      {unread ? <NewDot /> : null}
    </>
  );
  return href ? (
    <Link href={href} className={look}>
      {inside}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={look}>
      {inside}
    </button>
  );
}

export function NewDot() {
  return <span role="img" aria-label="New messages" className="size-3 shrink-0 rounded-full bg-fire" />;
}

/** Heads in bandanas, one for each colour given. */
export function HeadsIcon({ colours }: { colours: string[] }) {
  return (
    <svg viewBox="0 0 48 40" className="w-12">
      {[11, 37, 24].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i === 2 ? 22 : 17})`}>
          <path d="M-10 18 Q-10 8 0 8 Q10 8 10 18Z" fill="#4a3823" />
          <circle r="8" fill="#c98f5e" />
          <path d="M-8.4 -1 Q0 -5 8.4 -1 Q8 -9.5 0 -9.5 Q-8 -9.5 -8.4 -1Z" fill={colours[i % colours.length]} />
        </g>
      ))}
    </svg>
  );
}

export function NoteIcon() {
  return (
    <svg viewBox="0 0 48 40" className="w-12">
      <rect x="5" y="7" width="38" height="27" rx="4" fill="#f3e3bd" />
      <path d="M6 10 L24 24 L42 10" fill="none" stroke="#7a5b34" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}
