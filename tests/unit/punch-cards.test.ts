import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PunchCards } from "@/components/punch-cards";
import { demoPunchCards } from "@/lib/demo";
import { punchCardOffer, punchCardSchema } from "@/lib/punch-cards";

vi.mock("server-only", () => ({}));

const row = {
  id: "a",
  name: "Regulars",
  punches: 5,
  reward: "free_service",
  reward_value: null,
  services: [],
  min_spend: null,
};

describe("a punch card's offer", () => {
  // The app's test/punch_cards/punch_cards_test.dart has the same ones.
  it.each([
    [{}, "After 5 visits, get a free service."],
    [
      { punches: 9, reward: "percent_off", reward_value: 12.5, services: ["Blowout"] },
      "After 9 Blowout visits, get 12.5% off.",
    ],
    [
      {
        reward: "amount_off",
        reward_value: 15,
        services: ["Cut", "Gloss", "Color"],
        min_spend: 50,
      },
      "After 5 Cut, Gloss or Color visits of $50 or more, get $15 off.",
    ],
    [{ reward: "amount_off", reward_value: 1200.5 }, "After 5 visits, get $1,200.50 off."],
  ])("reads the way the app shows it: %j", (values, offer) => {
    expect(punchCardOffer(punchCardSchema.parse({ ...row, ...values }))).toBe(offer);
  });

  it("is on the page with its name, and nothing is without one", () => {
    const html = renderToStaticMarkup(createElement(PunchCards, { cards: demoPunchCards }));
    expect(html).toContain("Blowout card");
    expect(html).toContain("After 9 Wash &amp; blowout visits, get a free service.");
    expect(renderToStaticMarkup(createElement(PunchCards, { cards: [] }))).toBe("");
  });
});

describe("punch cards from the database", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "false");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-anonymous-key");
    vi.stubEnv("SUPABASE_SECRET_KEY", "test-server-secret");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function mockDatabase(offers: () => Response) {
    const requests: { url: URL; apikey: string | null; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(input instanceof Request ? input.url : String(input));
        if (url.pathname.endsWith("/BookingProfiles"))
          return Response.json([{ user_id: "stylist-user" }]);
        requests.push({
          url,
          apikey: new Headers(init?.headers).get("apikey"),
          body: JSON.parse(String(init?.body)),
        });
        return offers();
      }),
    );
    return requests;
  }
  const load = async () => (await import("@/lib/server/repository")).getPunchCards("jane-doe");

  it("asks for the owner's with the server key", async () => {
    const requests = mockDatabase(() =>
      Response.json([{ ...row, reward: "amount_off", reward_value: 15 }]),
    );
    expect(await load()).toEqual([
      {
        id: "a",
        name: "Regulars",
        punches: 5,
        reward: "amount_off",
        rewardValue: 15,
        services: [],
        minSpend: null,
      },
    ]);
    const [{ url, apikey, body }] = requests;
    expect(url.pathname).toMatch(/\/rpc\/punch_card_offers$/);
    expect(body).toEqual({ p_user_id: "stylist-user" });
    expect(apikey).toBe("test-server-secret");
  });

  it("leaves the page up when they can't be read", async () => {
    // The database doesn't have the function until its migration is applied.
    mockDatabase(() => Response.json({ code: "PGRST202", message: "none" }, { status: 404 }));
    expect(await load()).toEqual([]);
    mockDatabase(() => Response.json([{ ...row, reward: "a car" }]));
    expect(await load()).toEqual([]);
  });
});
