import { z } from "zod";

/** A punch card the stylist shows on their page. The app and its database count the visits. */
export const punchCardSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1),
    punches: z.number().int().positive(),
    reward: z.enum(["free_service", "percent_off", "amount_off"]),
    reward_value: z.number().positive().nullish(),
    services: z.array(z.string()).nullish(),
    min_spend: z.number().positive().nullish(),
  })
  .transform(({ reward_value, min_spend, services, ...card }) => ({
    ...card,
    rewardValue: reward_value ?? null,
    minSpend: min_spend ?? null,
    services: services ?? [],
  }));
export type PunchCard = z.infer<typeof punchCardSchema>;

/** "$15" for a whole amount, and otherwise "$12.50". */
const dollars = (amount: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
    .format(amount)
    .replace(/\.00$/, "");

/**
 * The whole offer: "After 9 visits, get a free service." Keep it the same as `PunchCard.offer` in
 * the app's lib/src/features/punch_cards/punch_card_models.dart, which stylists see as they write it.
 */
export function punchCardOffer({ punches, reward, rewardValue, services, minSpend }: PunchCard) {
  const kind =
    services.length > 1
      ? `${services.slice(0, -1).join(", ")} or ${services.at(-1)} visits`
      : services.length
        ? `${services[0]} visits`
        : "visits";
  const least = minSpend === null ? "" : ` of ${dollars(minSpend)} or more`;
  const prize =
    reward === "free_service"
      ? "a free service"
      : reward === "percent_off"
        ? `${rewardValue ?? 0}% off`
        : `${dollars(rewardValue ?? 0)} off`;
  return `After ${punches} ${kind}${least}, get ${prize}.`;
}
