import { describe, expect, it } from "vitest";
import {
  availableSlots,
  bookingPayload,
  bookingRequestSchema,
  bookingWindow,
  describeBookingLimits,
  detailsSchema,
  internationalPhone,
  isCalendarDate,
  localDate,
  normalizePhone,
  parseLocalDate,
  salonNow,
  scheduleBlockPeriods,
  servicePrice,
  sortServices,
  wallClock,
} from "@/lib/booking";
import { demoAvailability, demoServices } from "@/lib/demo";
import { profileSchema, serviceSchema, type ScheduleBlock } from "@/lib/models";

const now = { date: "2026-10-19", time: "08:00" };
const input = {
  slug: "jane-doe",
  serviceId: "cut",
  date: "2026-10-20",
  time: "10:30",
  firstName: " Alex ",
  lastName: " Smith ",
  email: "alex@example.com",
  phone: "+1 (555) 123-4567",
  notes: " A little shorter. ",
  smsConsent: true,
  timeZone: "America/Chicago",
};
const block: ScheduleBlock = {
  date: null,
  start_time: "12:00:00",
  end_time: "13:00:00",
  is_daily: false,
  is_weekly: false,
  days_of_week: null,
};

describe("schedule blocks", () => {
  it.each([19, 20, 21, 22, 23, 24, 25])("applies daily blocks on October %i", (day) => {
    expect(scheduleBlockPeriods(`2026-10-${day}`, [{ ...block, is_daily: true }])).toEqual([
      { appointment_start_time: "12:00:00", appointment_end_time: "13:00:00" },
    ]);
  });
  it("uses Monday=0 and Sunday=6, trims weekly day values, and skips unselected days", () => {
    const weekly = [{ ...block, is_weekly: true, days_of_week: "0, 2,6" }];
    for (const day of [19, 21, 25]) {
      expect(scheduleBlockPeriods(`2026-10-${day}`, weekly)).toHaveLength(1);
    }
    for (const day of [20, 22, 23, 24]) {
      expect(scheduleBlockPeriods(`2026-10-${day}`, weekly)).toEqual([]);
    }
    expect(scheduleBlockPeriods("2026-10-26", weekly)).toHaveLength(1);
  });
  it.each([
    { is_daily: false, is_weekly: false },
    { is_daily: true, is_weekly: true },
  ])("limits dated blocks to their date even with recurrence flags: %j", (flags) => {
    const dated = [{ ...block, ...flags, date: input.date, days_of_week: "0,1,2,3,4,5,6" }];
    expect(scheduleBlockPeriods(input.date, dated)).toHaveLength(1);
    expect(scheduleBlockPeriods("2026-10-19", dated)).toEqual([]);
    expect(scheduleBlockPeriods("2026-10-27", dated)).toEqual([]);
  });
  it("ignores undated blocks without recurrence and weekly blocks without selected days", () => {
    expect(
      scheduleBlockPeriods("2026-10-19", [
        block,
        { ...block, is_daily: null, is_weekly: null },
        { ...block, is_weekly: true },
        { ...block, is_weekly: true, days_of_week: " , , " },
      ]),
    ).toEqual([]);
  });
  it("treats a block ending at midnight as lasting through the end of the day", () => {
    const busy = scheduleBlockPeriods(input.date, [
      { ...block, date: input.date, start_time: "15:00:00", end_time: "00:00:00" },
    ]);
    const slots = availableSlots(input.date, demoServices[2], demoAvailability, busy, now);
    expect(slots).toContain("14:30");
    expect(slots).not.toContain("15:00");
    expect(slots).not.toContain("16:30");
  });
  it("removes every service overlapping a block while allowing exact boundaries", () => {
    const busy = scheduleBlockPeriods(input.date, [{ ...block, date: input.date }]);
    const slots = availableSlots(input.date, demoServices[0], demoAvailability, busy, now);
    expect(slots).toContain("11:00");
    expect(slots).not.toContain("11:30");
    expect(slots).not.toContain("12:00");
    expect(slots).not.toContain("12:30");
    expect(slots).toContain("13:00");
    const longer = availableSlots(input.date, demoServices[1], demoAvailability, busy, now);
    expect(longer).toContain("10:00");
    expect(longer).not.toContain("10:30");
    expect(longer).not.toContain("11:00");
    expect(longer).toContain("13:00");
  });
});

describe("availability", () => {
  it("blocks overlapping appointments, including HH:mm:ss database values", () => {
    const slots = availableSlots(
      input.date,
      demoServices[0],
      demoAvailability,
      [{ appointment_start_time: "09:00:00", appointment_end_time: "10:00:00" }],
      now,
    );
    expect(slots).not.toContain("09:00");
    expect(slots).not.toContain("09:30");
    expect(slots).toContain("10:00");
    const crossing = availableSlots(
      input.date,
      demoServices[1],
      demoAvailability,
      [{ appointment_start_time: "10:00:00", appointment_end_time: "11:00:00" }],
      now,
    );
    expect(crossing).not.toContain("09:00");
    expect(crossing).toContain("11:00");
  });
  it("requires the full service to fit before closing", () => {
    const slots = availableSlots(input.date, demoServices[1], demoAvailability, [], now);
    expect(slots.at(-1)).toBe("15:00");
    expect(slots).not.toContain("15:30");
  });
  it("uses Monday-based schedules and handles closed days", () => {
    const monday = demoAvailability.filter((item) => item.day_of_week === 0);
    expect(availableSlots("2026-10-19", demoServices[0], monday, [], now)).toContain("09:00");
    expect(availableSlots("2026-10-20", demoServices[0], monday, [], now)).toEqual([]);
  });
  it("removes past dates and past or current times", () => {
    expect(availableSlots("2026-10-18", demoServices[0], demoAvailability, [], now)).toEqual([]);
    const slots = availableSlots("2026-10-19", demoServices[0], demoAvailability, [], {
      date: now.date,
      time: "10:00",
    });
    expect(slots[0]).toBe("10:30");
  });
  it("combines multiple working windows without duplicate slots", () => {
    const windows = [
      demoAvailability[1],
      { ...demoAvailability[1], start_at: "13:00", end_at: "15:00" },
    ];
    const slots = availableSlots(input.date, demoServices[0], windows, [], now);
    expect(slots.length).toBe(new Set(slots).size);
  });
});

describe("booking validation and payload", () => {
  it("accepts legacy service rows with numeric IDs and no optional image column", () => {
    const service = serviceSchema.parse({
      id: 42,
      slug: "jane-doe",
      name: "Haircut",
      duration_minutes: 60,
      price: 85,
      is_active: true,
      created_at: "2026-01-01T00:00:00Z",
    });
    expect(service.id).toBe("42");
    expect(service.image_url).toBeUndefined();
    expect(service).not.toHaveProperty("created_at");
  });
  it("keeps local calendar dates and rejects impossible dates", () => {
    expect(localDate(parseLocalDate("2026-10-20"))).toBe("2026-10-20");
    expect(isCalendarDate("2026-02-30")).toBe(false);
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(wallClock("America/Chicago", new Date("2026-10-20T02:30:00Z"))).toEqual({
      date: "2026-10-19",
      time: "21:30",
    });
  });
  it("requires contact fields, a valid US phone, and an answer about texts", () => {
    expect(detailsSchema.safeParse({ ...input, firstName: "", phone: "555" }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...input, smsConsent: undefined }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...input, slug: "../other" }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...input, timeZone: "made-up" }).success).toBe(false);
    expect(bookingRequestSchema.safeParse(input).success).toBe(true);
    expect(detailsSchema.parse({ ...input, email: " alex@example.com " }).email).toBe(
      "alex@example.com",
    );
  });
  it("normalizes a US country code without dropping national digits", () => {
    expect(normalizePhone("+1 (555) 123-4567")).toBe("5551234567");
    expect(normalizePhone("1551234567")).toBe("1551234567");
  });
  it.each(["+1 (555) 123-4567", "5551234567", "15551234567", "555.123.4567"])(
    "stores %s in the international format Blend IQ saves contacts with",
    (phone) => {
      expect(internationalPhone(phone)).toBe("+15551234567");
    },
  );
  it("accepts an optional UUID request key for retries", () => {
    const requestKey = "8b3f9a3e-2f4c-4d7a-9c1e-5a6b7c8d9e0f";
    expect(bookingRequestSchema.parse({ ...input, requestKey }).requestKey).toBe(requestKey);
    expect(bookingRequestSchema.parse(input).requestKey).toBeUndefined();
    expect(bookingRequestSchema.safeParse({ ...input, requestKey: "retry-1" }).success).toBe(false);
  });
  it("keeps the appointment fields and computes the end time", () => {
    expect(bookingPayload(input, demoServices[0])).toEqual({
      stylist_slug: "jane-doe",
      services: "Signature haircut",
      client_name: "Alex Smith",
      client_email: "alex@example.com",
      client_phone: "+15551234567",
      appointment_date: "2026-10-20",
      appointment_start_time: "10:30",
      appointment_end_time: "11:30",
      notes: "A little shorter.",
      status: "requested",
      price: 85,
      is_online_booking: true,
    });
    expect(bookingPayload({ ...input, notes: " " }, demoServices[0]).notes).toBeNull();
  });
});

describe("booking limits", () => {
  // 10:30:20 on Monday the 19th in Chicago, five hours behind UTC.
  const instant = new Date("2026-10-19T15:30:20Z");
  const chicago = -300;
  const slots = (date: string, limits: Parameters<typeof bookingWindow>[0]) =>
    availableSlots(
      date,
      demoServices[0],
      demoAvailability,
      [],
      { date: "2026-10-19", time: "10:30" },
      bookingWindow(limits, instant),
    );

  it("changes nothing without limits", () => {
    expect(bookingWindow({}, instant)).toEqual({ earliest: null, lastDate: null });
    expect(slots("2027-10-19", {})).not.toEqual([]);
  });
  it("starts offering times once the notice has passed on the stylist's clock", () => {
    const limits = { min_notice_hours: 24, utc_offset_minutes: chicago };
    expect(slots("2026-10-19", limits)).toEqual([]);
    // 10:30 is 20 seconds too soon.
    expect(slots("2026-10-20", limits)[0]).toBe("11:00");
    expect(slots("2026-10-21", limits)[0]).toBe("09:00");
  });
  it("stops after the last day, counted from the stylist's today", () => {
    const limits = { max_days_ahead: 7, utc_offset_minutes: chicago };
    expect(slots("2026-10-26", limits)).not.toEqual([]);
    expect(slots("2026-10-27", limits)).toEqual([]);
    // Already the 20th in UTC, but still the 19th for the stylist.
    const evening = new Date("2026-10-20T03:00:00Z");
    expect(bookingWindow(limits, evening).lastDate).toBe("2026-10-26");
  });
  it("matches the database when the stylist's offset isn't known", () => {
    expect(bookingWindow({ min_notice_hours: 24, max_days_ahead: 7 }, instant)).toEqual({
      earliest: null,
      lastDate: "2026-10-27",
    });
  });
  it("follows the stylist's time zone instead of an offset saved in another season", () => {
    const limits = {
      min_notice_hours: 24,
      max_days_ahead: 7,
      utc_offset_minutes: -360,
      time_zone: "America/Chicago",
    };
    expect(bookingWindow(limits, instant)).toEqual({
      earliest: "2026-10-20T10:30:20",
      lastDate: "2026-10-26",
    });
    // An hour behind UTC-5 once daylight saving time ends on November 1.
    expect(bookingWindow(limits, new Date("2026-11-02T15:30:20Z")).earliest).toBe(
      "2026-11-03T09:30:20",
    );
    expect(bookingWindow({ ...limits, utc_offset_minutes: null }, instant).lastDate).toBe(
      "2026-10-26",
    );
    expect(describeBookingLimits({ min_notice_hours: 24, time_zone: "UTC" })).toBe(
      "Your stylist takes online requests at least 24 hours ahead.",
    );
  });
  it("tells visitors about the limits", () => {
    expect(describeBookingLimits({})).toBeNull();
    expect(describeBookingLimits({ min_notice_hours: 0, utc_offset_minutes: 0 })).toBeNull();
    expect(describeBookingLimits({ min_notice_hours: 24 })).toBeNull();
    expect(
      describeBookingLimits({ min_notice_hours: 1, max_days_ahead: 30, utc_offset_minutes: 0 }),
    ).toBe("Your stylist takes online requests at least 1 hour and up to 30 days ahead.");
    expect(describeBookingLimits({ min_notice_hours: 72, utc_offset_minutes: 0 })).toBe(
      "Your stylist takes online requests at least 3 days ahead.",
    );
  });
});

describe("the time at the salon", () => {
  // Noon in Chicago is 10 AM in Los Angeles.
  const instant = new Date("2026-10-19T17:00:00Z");
  const offered = (time_zone: string | null) =>
    availableSlots(
      "2026-10-19",
      demoServices[0],
      demoAvailability,
      [],
      salonNow({ time_zone }, "America/Los_Angeles", instant),
    )[0];

  it("never offers a visitor in another time zone a time that has passed", () => {
    expect(offered("America/Chicago")).toBe("12:30");
  });
  it("uses the visitor's clock until the stylist's is known", () => {
    expect(offered(null)).toBe("10:30");
  });
  it("can be another day", () => {
    const late = new Date("2026-10-20T05:30:00Z");
    expect(salonNow({ time_zone: "America/Chicago" }, "America/Los_Angeles", late)).toEqual({
      date: "2026-10-20",
      time: "00:30",
    });
  });
});

describe("a stylist's name", () => {
  it.each([
    [null, "jane-doe", "Jane Doe"],
    ["  ", "studio-54-hair", "Studio 54 Hair"],
    [" Jane’s Chair ", "jane-doe", "Jane’s Chair"],
  ])("shows %j at /%s as %s", (display_name, slug, shown) => {
    expect(profileSchema.parse({ id: 1, slug, display_name }).display_name).toBe(shown);
  });
});

describe("the service menu", () => {
  const service = demoServices[0];

  it("says when a price is only where it starts", () => {
    expect(servicePrice({ price: 180, price_is_from: true })).toBe("from $180.00");
    for (const price_is_from of [false, null, undefined])
      expect(servicePrice({ price: 180, price_is_from })).toBe("$180.00");
  });

  it("follows the stylist's order, then the name", () => {
    const menu = [
      { ...service, name: "Trim" },
      { ...service, name: "Gloss", position: 2 },
      { ...service, name: "Blowout" },
      { ...service, name: "Color", position: 1 },
    ];
    expect(sortServices(menu).map(({ name }) => name)).toEqual([
      "Color",
      "Gloss",
      "Blowout",
      "Trim",
    ]);
  });
});
