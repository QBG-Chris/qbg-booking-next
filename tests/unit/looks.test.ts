import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { demoProfile, demoProfileFor } from "@/lib/demo";
import { bookingLooks, longestWord, pageWording } from "@/lib/looks";
import { profileSchema } from "@/lib/models";
import { profileAppearance } from "@/lib/theme";

vi.mock("server-only", () => ({}));

const row = { id: 1, slug: "jane-doe", display_name: "Jane Doe", user_id: "stylist-user" };
const chosen = {
  look: "luxe",
  logo_url: "stylist-user/logo_1.png",
  welcome_line: "  By appointment  ",
  tagline: "",
  book_label: "Book with Jane",
  confirmation_note: null,
  hide_blendiq_credit: true,
};

describe("looks", () => {
  it.each(bookingLooks.filter((look) => look !== "classic"))(
    "%s has a palette for both themes",
    (look) => {
      const css = readFileSync("src/app/looks.css", "utf8");
      for (const theme of ["light", "dark"])
        expect(css).toContain(`.${theme}[data-look="${look}"]`);
    },
  );

  it.each([undefined, null, "", "neon"])("shows Classic when the look is %s", (look) => {
    const profile = profileSchema.parse({ ...row, look });
    expect(profileAppearance(profile).look).toBe("classic");
  });

  it("uses the stylist's words, and the site's where there are none", () => {
    expect(pageWording(profileSchema.parse({ ...row, ...chosen }))).toEqual({
      welcomeLine: "By appointment",
      tagline: "A fresh look starts here.",
      bookLabel: "Book with Jane",
    });
  });

  it.each([
    ["Jane Doe", 4.4],
    // A name can break after a hyphen.
    ["Alexandria Montgomery-Smith", 11.4],
    ["SALON HAMMERSMITH", 15.4],
    ["Zoë 💇‍♀️", 4],
    ["", 1],
  ])("measures the longest word of %s", (name, letters) => {
    expect(longestWord(name)).toBeCloseTo(letters);
  });

  it("previews every look in demo mode, and nobody else", () => {
    expect(demoProfileFor("jane-doe")).toBe(demoProfile);
    for (const look of bookingLooks) {
      expect(demoProfileFor(`jane-doe-${look}`)).toMatchObject({ look, theme: "light" });
      expect(demoProfileFor(`jane-doe-${look}-dark`)).toMatchObject({ look, theme: "dark" });
    }
    for (const slug of ["sam", "jane-doe-", "jane-doe-neon", "jane-doe-luxe-pink"])
      expect(demoProfileFor(slug)).toBeNull();
  });
});

describe("a stylist's look from the database", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "false");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-anonymous-key");
    vi.stubEnv("SUPABASE_SECRET_KEY", "test-server-secret");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Answers like PostgREST. [plan] is what plan_tier says, or null when it can't be read. */
  function mockDatabase(profile: object, plan: string | null, hasColumns = true) {
    const selects: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(input instanceof Request ? input.url : String(input));
        if (url.pathname.endsWith("/rpc/plan_tier"))
          return plan ? Response.json(plan) : Response.json({ message: "down" }, { status: 500 });
        if (!url.pathname.endsWith("/BookingProfiles")) return Response.json([]);
        const select = url.searchParams.get("select")!;
        selects.push(select);
        if (!hasColumns && select.includes("look"))
          return Response.json({ code: "42703", message: "no such column" }, { status: 400 });
        return Response.json([profile]);
      }),
    );
    return selects;
  }
  const load = async () => (await import("@/lib/server/repository")).getProfile("jane-doe");

  it("reads the look, wording and logo", async () => {
    mockDatabase({ ...row, ...chosen, is_enabled: true }, "pro");
    expect(await load()).toMatchObject({
      look: "luxe",
      welcome_line: "By appointment",
      logo_url:
        "https://example.supabase.co/storage/v1/object/public/BookingProfiles/stylist-user/logo_1.png",
    });
  });

  it.each([
    ["pro", true],
    ["plus", false],
    ["free", false],
    // A failed lookup shouldn't take away what a stylist pays for.
    [null, true],
  ])("on the %s plan, hiding the BlendIQ credit is %s", async (plan, hidden) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockDatabase({ ...row, ...chosen, is_enabled: true }, plan);
    const profile = await load();
    expect(profile?.hide_blendiq_credit).toBe(hidden);
    // The look stays after a plan ends.
    expect(profile?.look).toBe("luxe");
  });

  it("keeps pages up on a database without the columns", async () => {
    const selects = mockDatabase({ ...row, is_enabled: true }, "free", false);
    const profile = await load();
    expect(profile).toMatchObject({ display_name: "Jane Doe", is_enabled: true });
    expect(profileAppearance(profile!).look).toBe("classic");
    expect(selects.filter((select) => select.startsWith("id,slug"))).toHaveLength(2);
  });
});
