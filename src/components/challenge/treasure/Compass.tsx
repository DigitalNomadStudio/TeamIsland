/** The eight ways round from the top. The four plain ones are bigger. */
const WAYS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

/** For anybody who doesn't know their east from their west. North is always up. */
export function Compass({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label="Compass. North is up, east is right, south is down, west is left." className={className}>
      <circle cx="50" cy="50" r="27" className="fill-night-2 stroke-edge" strokeWidth="1.5" />
      {WAYS.map((way, i) => (
        <path
          key={way}
          d="M50 50 L45.5 44 L50 26 L54.5 44 Z"
          transform={`rotate(${i * 45} 50 50)${i % 2 ? " translate(9 9) scale(0.82)" : ""}`}
          className={way === "N" ? "fill-fire" : i % 2 ? "fill-edge" : "fill-sand"}
        />
      ))}
      {WAYS.map((way, i) => {
        const turn = (i * Math.PI) / 4;
        return (
          <text
            key={way}
            x={Math.round(50 + Math.sin(turn) * 39)}
            y={Math.round(50 - Math.cos(turn) * 39)}
            textAnchor="middle"
            dominantBaseline="central"
            className={way === "N" ? "fill-fire font-bold" : i % 2 ? "fill-mute" : "fill-sand font-bold"}
            fontSize={i % 2 ? 11 : 15}
          >
            {way}
          </text>
        );
      })}
    </svg>
  );
}
