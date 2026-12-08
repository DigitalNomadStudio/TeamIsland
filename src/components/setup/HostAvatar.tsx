/**
 * Head-and-shoulders for the two hosts, drawn rather than photographed.
 *
 * Inline SVG in the theme's own colours, so the pictures sit in the same world
 * as the rest of the island art and follow it if the palette moves. They are
 * stand-ins for proper art, but stand-ins that look chosen: flat, two tone, and
 * readable at the size the picker shows them.
 *
 * Nothing moves. Decision (8 December 2026): the words and the voice carry the
 * character, so animating these would buy nothing.
 */

/** Vela: cool, level, a beacon behind her. A blunt bob and a look that waits. */
function Vela() {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label="Vela" className="h-full w-full">
      <defs>
        <radialGradient id="vela-bg" cx="50%" cy="32%" r="78%">
          <stop offset="0%" stopColor="#332a44" />
          <stop offset="100%" stopColor="#15111d" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill="url(#vela-bg)" />
      {/* The beacon she is the voice of. */}
      <circle cx="32" cy="26" r="17" fill="none" stroke="var(--color-gold)" strokeWidth="0.8" opacity="0.45" />
      <circle cx="32" cy="26" r="22" fill="none" stroke="var(--color-gold)" strokeWidth="0.5" opacity="0.18" />
      {/* Shoulders, light enough to read against the night. */}
      <path d="M6 64c1.8-11.5 12-18.5 26-18.5S56.2 52.5 58 64z" fill="#473d5e" />
      <path d="M26.5 50c1.6 2.6 9.4 2.6 11 0l-1.2 6.5h-8.6z" fill="#2f2840" />
      {/* Neck into the shoulders, not floating above them. */}
      <path d="M28 36h8v9.5c0 2.2-8 2.2-8 0z" fill="var(--color-sand-2)" />
      {/* Head. */}
      <ellipse cx="32" cy="26" rx="11" ry="12.8" fill="var(--color-sand)" />
      {/* A blunt bob: a cap over the top, two straight panels cut at the jaw. */}
      <path d="M20.8 27.5C20.4 17.4 25 12 32 12s11.6 5.4 11.2 15.5c-.9-5.4-2.2-7.9-3.8-9.1-2.3 1.9-4.8 2.7-7.4 2.7s-5.1-.8-7.4-2.7c-1.6 1.2-2.9 3.7-3.8 9.1z" fill="#191325" />
      <rect x="19.3" y="21.5" width="3.9" height="16.5" rx="1.9" fill="#191325" />
      <rect x="40.8" y="21.5" width="3.9" height="16.5" rx="1.9" fill="#191325" />
      {/* A level look that is in no hurry. */}
      <rect x="26.3" y="26.4" width="4.2" height="1.5" rx="0.75" fill="var(--color-ink)" />
      <rect x="33.5" y="26.4" width="4.2" height="1.5" rx="0.75" fill="var(--color-ink)" />
      <rect x="29.6" y="32.6" width="4.8" height="1.2" rx="0.6" fill="var(--color-ink)" opacity="0.7" />
    </svg>
  );
}

/** Hollis: warm, broad-brimmed, has seen every season of this before. */
function Hollis() {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label="Hollis" className="h-full w-full">
      <defs>
        <radialGradient id="hollis-bg" cx="50%" cy="76%" r="84%">
          <stop offset="0%" stopColor="#452c15" />
          <stop offset="100%" stopColor="#1a1109" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill="url(#hollis-bg)" />
      {/* Shoulders, and a collar he has never once done up. */}
      <path d="M5 64c1.8-11.8 12.4-18.5 27-18.5S57.2 52.2 59 64z" fill="#6b5231" />
      <path d="M26 49.5 32 59l6-9.5-2.4-3.6h-7.2z" fill="var(--color-sand-2)" opacity="0.92" />
      {/* Neck into the shoulders. */}
      <path d="M28 36h8v9.4c0 2.2-8 2.2-8 0z" fill="#e2c493" />
      {/* Head, then a short beard that hugs the jaw. */}
      <ellipse cx="32" cy="27" rx="11" ry="12.4" fill="var(--color-sand)" />
      <path d="M21.4 27.6c.7 8 5.2 12 10.6 12s9.9-4 10.6-12c-1.1 4.6-5.4 6.2-10.6 6.2s-9.5-1.6-10.6-6.2z" fill="#7d6340" opacity="0.55" />
      {/* The brim does most of the work. */}
      <path d="M32 11c5.7 0 9.4 3.6 9.4 10.2h-18.8C12.6 14.6 26.3 11 32 11z" fill="#60472a" />
      <ellipse cx="32" cy="21.4" rx="18.5" ry="4.2" fill="#4c3720" />
      <path d="M22.6 20.1h18.8v1.8H22.6z" fill="var(--color-fire)" opacity="0.6" />
      {/* Eyes under the brim, steady, and a mouth that is nearly a smile. */}
      <circle cx="28.1" cy="27.4" r="1.35" fill="var(--color-ink)" />
      <circle cx="35.9" cy="27.4" r="1.35" fill="var(--color-ink)" />
      <path d="M29.2 33c1.8 1.1 3.8 1.1 5.6 0" stroke="var(--color-ink)" strokeWidth="1.1" strokeLinecap="round" fill="none" opacity="0.85" />
    </svg>
  );
}

const FACES: Record<string, () => React.JSX.Element> = { vela: Vela, hollis: Hollis };

/** The picture for a host, in a circle. Initials for any host we have no art for. */
export function HostAvatar({ hostId, name }: { hostId: string; name: string }) {
  const Face = FACES[hostId];
  return (
    <span className="block size-14 shrink-0 overflow-hidden rounded-full border border-edge">
      {Face ? (
        <Face />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-night-2 text-sm text-mute">
          {name.slice(0, 1)}
        </span>
      )}
    </span>
  );
}
