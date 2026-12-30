import { Gift } from "lucide-react";
import { punchCardOffer, type PunchCard } from "@/lib/punch-cards";

/** What regulars get. Punches are added in the app, so there's nothing for a client to do here. */
export function PunchCards({ cards }: { cards: PunchCard[] }) {
  if (!cards.length) return null;
  return (
    <section aria-labelledby="punch-cards-title" className="mt-6 rounded-xl border bg-muted/40 p-4">
      <h2 id="punch-cards-title" className="flex items-center gap-2 text-sm font-semibold">
        <Gift aria-hidden className="size-4 shrink-0 text-primary" />
        For regulars
      </h2>
      <ul className="mt-3 space-y-3 text-sm">
        {cards.map((card) => (
          <li key={card.id} className="break-words">
            <p className="font-medium">{card.name}</p>
            <p className="mt-0.5 leading-6 text-muted-foreground">{punchCardOffer(card)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
