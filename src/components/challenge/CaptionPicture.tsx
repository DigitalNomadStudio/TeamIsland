import type { CaptionScene } from "./demoGroup";

const WORDS: Record<CaptionScene, string> = {
  crab: "A crab in a chef's hat toasting a marshmallow over a campfire",
  pelican: "A pelican in a tie sitting at a laptop on the beach",
  coconut: "A coconut in sunglasses floating on a raft with a drink",
};

/** The picture the host drops. Drawn here, so there is nobody's photo to ask about. */
export function CaptionPicture({ scene }: { scene: CaptionScene }) {
  const ink = { stroke: "#120f0b", strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <svg viewBox="0 0 320 220" role="img" aria-label={WORDS[scene]} className="w-full rounded-2xl border border-edge">
      {scene === "crab" ? (
        <>
          <rect width="320" height="220" fill="#241a3a" />
          <circle cx="262" cy="42" r="18" fill="#f6ecd6" />
          <rect y="166" width="320" height="54" fill="#a98a58" />
          <path {...ink} fill="none" d="M76 150 L54 172 M92 158 L76 182 M164 158 L180 182 M180 150 L202 172" strokeWidth={6} />
          <path {...ink} fill="none" d="M74 128 Q48 120 48 98 M182 128 Q206 124 214 108" strokeWidth={7} />
          <path {...ink} fill="#e5532d" d="M30 92 Q34 64 58 70 L50 86 L68 84 Q68 106 48 104 Q34 104 30 92 Z" />
          <path {...ink} fill="none" d="M208 110 L268 128" strokeWidth={5} stroke="#6b4a2a" />
          <path {...ink} fill="#e5532d" d="M200 112 Q196 92 212 90 L212 102 L226 98 Q228 116 212 120 Z" />
          <ellipse {...ink} cx="128" cy="138" rx="62" ry="36" fill="#e5532d" />
          <path {...ink} d="M110 108 V92 M146 108 V92" />
          <circle {...ink} cx="110" cy="90" r="9" fill="#fff" />
          <circle {...ink} cx="146" cy="90" r="9" fill="#fff" />
          <circle cx="113" cy="91" r="4" fill="#120f0b" />
          <circle cx="149" cy="91" r="4" fill="#120f0b" />
          <path {...ink} fill="none" d="M112 148 Q128 160 144 148" />
          <path {...ink} fill="#fff" d="M104 78 V58 Q88 56 94 40 Q100 28 114 34 Q128 18 142 34 Q158 28 162 42 Q166 56 152 58 V78 Z" />
          <rect {...ink} x="260" y="116" width="22" height="18" rx="6" fill="#fff8ea" />
          <path {...ink} fill="#ff7a1a" d="M270 196 Q238 184 258 158 Q262 170 268 164 Q264 146 276 138 Q278 154 290 162 Q306 182 278 196 Z" />
          <path fill="#ffd21f" d="M272 192 Q258 184 268 170 Q278 176 280 168 Q290 184 276 192 Z" />
          <path {...ink} strokeWidth={8} stroke="#6b4a2a" d="M248 200 L300 190 M250 190 L298 202" />
        </>
      ) : null}
      {scene === "pelican" ? (
        <>
          <rect width="320" height="220" fill="#7cc6d8" />
          <rect y="112" width="320" height="30" fill="#2b8ca6" />
          <rect y="138" width="320" height="82" fill="#e3c98e" />
          <path {...ink} fill="none" strokeWidth={6} stroke="#e08a1e" d="M100 176 V204 M124 176 V204" />
          <path {...ink} fill="#fff" d="M66 160 Q60 112 104 104 Q100 72 112 52 Q124 34 142 42 Q160 52 150 74 Q138 96 148 120 Q156 172 112 180 Q78 182 66 160 Z" />
          <path {...ink} fill="#ffb52e" d="M150 56 L232 78 Q196 112 156 92 Q146 84 150 56 Z" />
          <path {...ink} fill="none" d="M151 66 L230 78" />
          <circle cx="136" cy="58" r="5" fill="#120f0b" />
          <path {...ink} fill="#e5322d" d="M132 104 L146 104 L142 114 L152 148 L140 160 L128 148 L136 114 Z" />
          <path {...ink} fill="#dfe6ea" d="M84 120 Q72 152 104 160 Q124 160 130 146" />
          <rect {...ink} x="176" y="168" width="104" height="12" rx="3" fill="#6b4a2a" />
          <path {...ink} strokeWidth={6} stroke="#6b4a2a" d="M190 182 V208 M266 182 V208" />
          <path {...ink} fill="#3a3f47" d="M206 166 L216 122 H270 L262 166 Z" />
          <path {...ink} fill="#3a3f47" d="M180 166 H262 V172 H180 Z" />
          <circle cx="240" cy="144" r="5" fill="#f6ecd6" />
        </>
      ) : null}
      {scene === "coconut" ? (
        <>
          <rect width="320" height="220" fill="#ffb469" />
          <circle cx="246" cy="84" r="34" fill="#ffe08a" />
          <rect y="112" width="320" height="108" fill="#1f86a3" />
          <path fill="none" stroke="#9fe0ea" strokeWidth="4" strokeLinecap="round" d="M20 144 q12 -8 24 0 t24 0 M246 152 q12 -8 24 0 t24 0 M36 200 q12 -8 24 0 t24 0 M214 204 q12 -8 24 0 t24 0" />
          <path {...ink} fill="#b07a42" d="M62 160 H258 L248 184 H72 Z" />
          <path {...ink} fill="none" d="M100 160 L104 184 M140 160 V184 M180 160 V184 M220 160 L216 184" />
          <circle {...ink} cx="150" cy="112" r="50" fill="#7a4f2b" />
          <path {...ink} fill="none" stroke="#5b3a1f" d="M112 138 l10 6 M180 142 l10 -6 M140 152 l12 2 M118 82 l8 -6 M172 78 l8 5" />
          <path {...ink} fill="#120f0b" d="M106 98 H146 V108 Q144 122 126 122 Q108 122 106 108 Z M154 98 H194 V108 Q192 122 174 122 Q156 122 154 108 Z M146 100 H154" />
          <path stroke="#fff" strokeWidth="3" strokeLinecap="round" d="M114 106 l8 -3 M162 106 l8 -3" />
          <path {...ink} fill="none" d="M130 136 Q150 152 172 134" />
          <path {...ink} fill="#f6ecd6" d="M214 124 H244 L238 160 H220 Z" />
          <path {...ink} fill="#ff7a1a" d="M217 138 H241 L238 160 H220 Z" />
          <path {...ink} stroke="#e5322d" d="M232 136 L244 106" />
        </>
      ) : null}
    </svg>
  );
}
