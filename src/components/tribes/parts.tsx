/**
 * Small pieces the tribe screens share: the bandana, and a tribe with its people.
 */
import { bandanaName, type Player, type Tribe } from "@/modules/game-core";

/** The tribe colour as a bandana swatch, with the colour in words for anybody who cannot see it. */
export function Bandana({ colour, size = "md" }: { colour: string; size?: "md" | "lg" }) {
  const box = size === "lg" ? "h-10 w-16" : "h-4 w-7";
  return (
    <span
      role="img"
      aria-label={`${bandanaName(colour) || "tribe"} bandana`}
      className={`inline-block shrink-0 rounded-sm border border-night ${box}`}
      style={{ backgroundColor: colour, clipPath: "polygon(0 0, 100% 0, 88% 100%, 12% 100%)" }}
    />
  );
}

/** A tribe and everybody in it, in the order they came in. */
export function TribeCard({
  tribe,
  players,
  meId,
  captainId,
  highlight,
}: {
  tribe: Tribe;
  players: Player[];
  meId?: string;
  captainId?: string;
  /** Picking now. */
  highlight?: boolean;
}) {
  const name = (id: string) => players.find((p) => p.id === id)?.displayName ?? "Somebody";
  return (
    <section
      className={`rounded-md border bg-night-2 p-4 ${highlight ? "border-gold" : "border-edge"}`}
      style={{ borderTopColor: tribe.colour, borderTopWidth: 6 }}
    >
      <div className="flex items-center gap-3">
        <Bandana colour={tribe.colour} />
        <h2 className="text-2xl text-sand">{tribe.name}</h2>
        <span className="ml-auto text-sm text-mute">{tribe.memberIds.length}</span>
      </div>
      {tribe.memberIds.length === 0 ? (
        <p className="mt-2 text-sm text-mute">Nobody yet.</p>
      ) : (
        <ol className="mt-3 space-y-1">
          {tribe.memberIds.map((id) => (
            <li key={id} className={id === meId ? "text-gold" : "text-sand"}>
              {name(id)}
              {id === captainId && <span className="text-mute"> · captain</span>}
              {id === meId && <span className="text-mute"> (you)</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
