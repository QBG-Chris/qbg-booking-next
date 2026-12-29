import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { demoProfile, demoServices } from "@/lib/demo";
import { isWaitlistDate, waitlistEntry, waitlistRequestSchema } from "@/lib/waitlist";

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@supabase/supabase-js", () => ({ createClient }));

const requestKey = "8b3f9a3e-2f4c-4d7a-9c1e-5a6b7c8d9e0f";
const input = {
  slug: "jane-doe",
  serviceId: "cut",
  date: "2099-12-20",
  flexibleDays: 14,
  hours: "morning",
  firstName: " Alex ",
  lastName: "Smith",
  email: "alex@example.com",
  phone: "(555) 123-4567",
  notes: " ",
  requestKey,
  timeZone: "America/Chicago",
};
const entry = {
  client_name: "Alex Smith",
  client_phone: "+15551234567",
  client_email: "alex@example.com",
  services: "Signature haircut",
  duration_minutes: 60,
  earliest_date: "2099-12-20",
  latest_date: "2100-01-03",
  earliest_time: null,
  latest_time: "12:00",
  notes: null,
};

afterEach(() => {
  vi.useRealTimers();
});
beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2099-12-01T18:00:00Z"), toFake: ["Date"] });
  vi.resetModules();
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "false");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-anonymous-key");
  vi.stubEnv("SUPABASE_SECRET_KEY", "test-server-secret");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("waitlist details", () => {
  it("turns a request into the stylist's entry", () => {
    expect(waitlistEntry(waitlistRequestSchema.parse(input), demoServices[0])).toEqual(entry);
  });
  it.each([
    { flexibleDays: 3 },
    { hours: "midnight" },
    { date: "2099-02-30" },
    { phone: "123" },
    { requestKey: undefined },
    { timeZone: "Nowhere" },
    { notes: "x".repeat(1001) },
  ])("rejects %j", (change) => {
    expect(waitlistRequestSchema.safeParse({ ...input, ...change }).success).toBe(false);
  });
  it("accepts today through a year ahead in the visitor's time zone", () => {
    // Still the 10th in Chicago.
    const now = new Date("2026-12-11T03:00:00Z");
    expect(isWaitlistDate("2026-12-10", "America/Chicago", now)).toBe(true);
    expect(isWaitlistDate("2026-12-09", "America/Chicago", now)).toBe(false);
    expect(isWaitlistDate("2028-01-01", "America/Chicago", now)).toBe(false);
  });
});

describe("joining the waitlist", () => {
  async function database({
    waiting = 0,
    insertCode = "",
    plan = "plus",
    textsWaitlist = false,
  } = {}) {
    const requests: { method: string; url: URL; key: string | null; body: unknown }[] = [];
    const fetch = vi.fn(async (request: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(request));
      const method = init?.method ?? "GET";
      requests.push({
        method,
        url,
        key: new Headers(init?.headers).get("apikey"),
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      });
      if (url.pathname.endsWith("/BookingProfiles"))
        return Response.json({ ...demoProfile, user_id: "stylist-user" });
      if (url.pathname.endsWith("/BookingServices")) return Response.json(demoServices);
      if (url.pathname.endsWith("/rpc/plan_tier")) return Response.json(plan);
      if (url.pathname.endsWith("/rpc/texts_waitlist")) return Response.json(textsWaitlist);
      if (method === "PATCH") return new Response(null, { status: 204 });
      if (method === "HEAD")
        return new Response(null, { headers: { "Content-Range": `*/${waiting}` } });
      return insertCode
        ? Response.json({ code: insertCode, message: "private details" }, { status: 409 })
        : new Response(null, { status: 201 });
    });
    const actual =
      await vi.importActual<typeof import("@supabase/supabase-js")>("@supabase/supabase-js");
    createClient.mockImplementation((url, key, options) =>
      actual.createClient(url, key, { ...options, global: { fetch } }),
    );
    const { POST } = await import("@/app/api/waitlist/route");
    const post = (body: unknown = input) =>
      POST(
        new NextRequest("http://localhost/api/waitlist", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      );
    return {
      post,
      updates: () => requests.filter((request) => request.method === "PATCH"),
      inserts: () =>
        requests.filter(
          (request) => request.url.pathname.endsWith("/Waitlist") && request.method === "POST",
        ),
    };
  }

  it("adds them for the stylist who owns the link, with the server key", async () => {
    const { post, inserts } = await database();
    expect((await post()).status).toBe(201);
    expect(inserts()).toHaveLength(1);
    expect(inserts()[0]).toMatchObject({
      key: "test-server-secret",
      body: { ...entry, user_id: "stylist-user", source: "online", request_key: requestKey },
    });
  });
  it("records that someone agreed to texts, only when they did and were asked", async () => {
    const agreed = async (options: object, textConsent?: boolean) => {
      vi.resetModules();
      const { post, inserts } = await database({ plan: "pro", textsWaitlist: true, ...options });
      expect((await post({ ...input, textConsent })).status).toBe(201);
      return (inserts()[0].body as Record<string, unknown>).texts_agreed_at;
    };
    expect(await agreed({}, true)).toBe("2099-12-01T18:00:00.000Z");
    expect(await agreed({}, false)).toBeUndefined();
    expect(await agreed({})).toBeUndefined();
    // The stylist doesn't send any, so nobody was asked.
    expect(await agreed({ textsWaitlist: false }, true)).toBeUndefined();
    expect(await agreed({ plan: "plus" }, true)).toBeUndefined();
  });
  it("saves the agreement of someone who was already waiting", async () => {
    const { post, inserts, updates } = await database({
      waiting: 1,
      plan: "pro",
      textsWaitlist: true,
    });
    expect((await post({ ...input, textConsent: true })).status).toBe(201);
    expect(inserts()).toHaveLength(0);
    expect(updates()).toHaveLength(1);
    expect(updates()[0].body).toEqual({ texts_agreed_at: "2099-12-01T18:00:00.000Z" });
    const { searchParams } = updates()[0].url;
    expect(searchParams.get("user_id")).toBe("eq.stylist-user");
    expect(searchParams.get("client_phone")).toBe("eq.+15551234567");
    expect(searchParams.get("texts_agreed_at")).toBe("is.null");
  });
  it("is closed when the stylist's plan has no waitlist", async () => {
    const { post, inserts } = await database({ plan: "free" });
    expect((await post()).status).toBe(409);
    expect(inserts()).toHaveLength(0);
  });
  it("doesn't add someone already waiting for that day", async () => {
    const { post, inserts } = await database({ waiting: 1 });
    expect((await post()).status).toBe(201);
    expect(inserts()).toHaveLength(0);
  });
  it("treats a repeated request key as already saved", async () => {
    const { post } = await database({ insertCode: "23505" });
    expect((await post()).status).toBe(201);
  });
  it("hides database details when saving fails", async () => {
    const { post } = await database({ insertCode: "42P01" });
    const response = await post();
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toContain("private");
  });
  it("rejects past dates and unknown services before saving", async () => {
    const { post, inserts } = await database();
    expect((await post({ ...input, date: "2020-01-01" })).status).toBe(400);
    expect((await post({ ...input, serviceId: "gone" })).status).toBe(404);
    expect(inserts()).toHaveLength(0);
  });
});
