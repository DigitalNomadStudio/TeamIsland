/**
 * Finn, the guide, drawn to sit beside Hollis and Vela: flat, two tone, inline
 * SVG in the theme's colours. Our own character, made from scratch.
 *
 * Eager where the hosts are level: wide eyes, a grin, hair that has not seen a
 * comb since the island started. The fire and leaf edges either side of the
 * head are the glitch, a picture that has not quite finished loading.
 */
export function FinnFace() {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label="Finn" className="h-full w-full">
      <defs>
        <radialGradient id="finn-bg" cx="50%" cy="40%" r="80%">
          <stop offset="0%" stopColor="#1f3a2a" />
          <stop offset="100%" stopColor="#0d1a12" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill="url(#finn-bg)" />
      {/* Shoulders in a sun-faded singlet, and the lanyard that says guide. */}
      <path d="M6 64c1.8-11.5 12-18.5 26-18.5S56.2 52.5 58 64z" fill="#3f6b45" />
      <path d="M26 46.5 32 58l6-11.5" stroke="var(--color-fire)" strokeWidth="1.4" fill="none" />
      <rect x="29" y="56" width="6" height="7" rx="1" fill="var(--color-gold)" />
      {/* Neck. */}
      <path d="M28 36h8v9.5c0 2.2-8 2.2-8 0z" fill="var(--color-sand-2)" />
      {/* The glitch: the head's outline, offset, in fire and leaf. */}
      <ellipse cx="30.4" cy="26.5" rx="11.2" ry="12.6" fill="none" stroke="var(--color-fire)" strokeWidth="0.9" opacity="0.55" />
      <ellipse cx="33.6" cy="26.5" rx="11.2" ry="12.6" fill="none" stroke="#7fd0a0" strokeWidth="0.9" opacity="0.45" />
      {/* Head. */}
      <ellipse cx="32" cy="26.5" rx="11" ry="12.4" fill="var(--color-sand)" />
      {/* Hair: a mop of tufts, sticking up. */}
      <path
        d="M20.6 24.5c-.6-7.6 4.2-12.8 11.4-12.8 7.4 0 12 5.2 11.4 12.8-1-3.4-2.6-5.4-4.2-6.2l.6 3.2-3.4-4-1 3.4-2.8-4.4-1.6 4-2.6-3.6-.8 3.6-3-2.6.4 3.4c-1.8.8-3.3 2.4-4.4 3.2z"
        fill="#6b4a22"
      />
      <path d="M30 12.2 31.4 7.6l2 4.4z" fill="#6b4a22" />
      {/* Wide, eager eyes with a highlight each. */}
      <circle cx="27.6" cy="27" r="2.3" fill="var(--color-ink)" />
      <circle cx="36.4" cy="27" r="2.3" fill="var(--color-ink)" />
      <circle cx="28.3" cy="26.2" r="0.7" fill="var(--color-sand)" />
      <circle cx="37.1" cy="26.2" r="0.7" fill="var(--color-sand)" />
      {/* Eyebrows up, always. */}
      <path d="M25.4 23.2c1.4-.9 3-.9 4.4 0M34.2 23.2c1.4-.9 3-.9 4.4 0" stroke="var(--color-ink)" strokeWidth="1" strokeLinecap="round" fill="none" />
      {/* A grin that is slightly too big. */}
      <path d="M27 32.4c2.8 3.2 7.2 3.2 10 0z" fill="var(--color-ink)" />
      <path d="M28.4 32.8h7.2l-.6 1h-6z" fill="var(--color-sand)" />
    </svg>
  );
}

/** Finn in a circle, sized by the caller. */
export function FinnAvatar({ className = "size-20" }: { className?: string }) {
  return (
    <span className={`block shrink-0 overflow-hidden rounded-full border border-edge ${className}`}>
      <FinnFace />
    </span>
  );
}
