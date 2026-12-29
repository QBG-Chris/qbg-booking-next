import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Portfolio } from "@/components/portfolio";
import { demoPortfolio, demoProfile, demoServices } from "@/lib/demo";
import { portfolioNote, portfolioService, portfolioTitle } from "@/lib/portfolio";

vi.mock("server-only", () => ({}));

const photo = demoPortfolio[0];
const color = demoServices.find(({ id }) => id === "color")!;

describe("a portfolio photo", () => {
  it("books the service that made it, while the stylist offers it", () => {
    expect(portfolioService(photo, demoServices)).toBe(color);
    expect(portfolioService(photo, [])).toBeUndefined();
    expect(portfolioService({ ...photo, serviceId: null }, demoServices)).toBeUndefined();
  });

  it("tells the stylist which photo someone chose", () => {
    expect(portfolioNote(photo, color)).toContain("“Lived-in blonde”");
    expect(portfolioNote({ ...photo, caption: null }, color)).toContain("“Lived-in color”");
    expect(portfolioNote({ ...photo, caption: null })).toBe(
      "I’d love something like a photo in your portfolio.",
    );
    expect(portfolioTitle({ ...photo, caption: null })).toBe("Recent work");
  });
});

describe("the portfolio section", () => {
  const render = (props: Partial<Parameters<typeof Portfolio>[0]> = {}) =>
    renderToStaticMarkup(
      createElement(Portfolio, {
        profile: demoProfile,
        photos: demoPortfolio,
        services: demoServices,
        ...props,
      }),
    );

  it("isn't there without photos", () => {
    expect(render({ photos: [] })).toBe("");
  });

  it("only offers booking while the page takes bookings", () => {
    expect(render()).toContain(`/book/jane-doe?photo=${photo.id}`);
    const closed = render({ profile: { ...demoProfile, is_enabled: false } });
    expect(closed).toContain("Lived-in blonde");
    expect(closed).not.toContain("/book/");
  });

  it("starts with six, and shows finished work without a before", () => {
    const photos = Array.from({ length: 8 }, (_, i) => ({ ...photo, id: `${i}`, before: null }));
    const html = render({ photos });
    expect(html.match(/<li/g)).toHaveLength(6);
    expect(html).toContain("Show all 8");
    expect(html).not.toContain("Compare before and after");
    expect(render({ photos: photos.slice(0, 6) })).not.toContain("Show all");
  });
});

describe("portfolio photos from the database", () => {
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

  function mockDatabase(photos: () => Response) {
    const requests: { url: URL; apikey: string | null }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(input instanceof Request ? input.url : String(input));
        if (url.pathname.endsWith("/BookingProfiles"))
          return Response.json([{ user_id: "stylist-user" }]);
        requests.push({ url, apikey: new Headers(init?.headers).get("apikey") });
        return photos();
      }),
    );
    return requests;
  }
  const load = async () => (await import("@/lib/server/repository")).getPortfolio("jane-doe");

  it("reads the owner's photos with the server key, and never whose they are", async () => {
    const requests = mockDatabase(() =>
      Response.json([
        {
          photo_id: "a",
          before_path: "stylist-user/portfolio/a-before.jpg",
          after_path: "stylist-user/portfolio/a-after.jpg",
          caption: " Soft copper ",
          service_id: 7,
          identity_id: "private-client",
        },
        { photo_id: "b", before_path: null, after_path: "x.jpg", caption: "", service_id: null },
      ]),
    );
    const folder = "https://example.supabase.co/storage/v1/object/public/BookingProfiles/";
    expect(await load()).toEqual([
      {
        id: "a",
        before: `${folder}stylist-user/portfolio/a-before.jpg`,
        after: `${folder}stylist-user/portfolio/a-after.jpg`,
        caption: "Soft copper",
        serviceId: "7",
      },
      { id: "b", before: null, after: `${folder}x.jpg`, caption: null, serviceId: null },
    ]);
    const [{ url, apikey }] = requests;
    expect(url.pathname).toMatch(/\/PortfolioPhotos$/);
    expect(url.searchParams.get("user_id")).toBe("eq.stylist-user");
    expect(url.searchParams.get("select")).not.toContain("identity");
    expect(url.searchParams.get("order")).toBe("position.asc,created_at.desc");
    expect(apikey).toBe("test-server-secret");
  });

  it("leaves the page up when they can't be read", async () => {
    mockDatabase(() => Response.json({ code: "PGRST205", message: "no table" }, { status: 404 }));
    expect(await load()).toEqual([]);
  });
});
