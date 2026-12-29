import { z } from "zod";
import { requestImageUploadsSchema } from "./request-images";
import {
  slugSchema,
  type Availability,
  type BookingPayload,
  type BusyPeriod,
  type ClientDetails,
  type Profile,
  type ScheduleBlock,
  type Service,
} from "./models";

export const bookingUnavailableMessage =
  "Your stylist is not currently taking online booking requests. Please contact them directly.";

export function localDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}
export function isCalendarDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && localDate(parseLocalDate(value)) === value;
}
export const dateSchema = z.string().refine(isCalendarDate, "Choose a valid date.");
export function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
}
/** A validated US phone in the international format Blend IQ stores, such as +15551234567. */
export function internationalPhone(value: string): string {
  return `+1${normalizePhone(value)}`;
}
/** The request key was already used for a booking with different details. */
export class BookingRequestConflict extends Error {
  constructor() {
    super("Your booking details changed. Please review them and send your request again.");
  }
}
export const timeUnavailableMessage =
  "That time is no longer available. Please choose another time.";
/** The database refused the time, such as one that just became too soon to book online. */
export class BookingTimeUnavailable extends Error {
  constructor() {
    super(timeUnavailableMessage);
  }
}
export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return value.trimStart().startsWith("+") ? "+" : "";
  const hasCountryCode =
    value.trimStart().startsWith("+1") || (digits.length > 10 && digits.startsWith("1"));
  const national = hasCountryCode ? digits.slice(1) : digits;
  const prefix = hasCountryCode ? "+1" : "";
  if (!national) return prefix;
  const formatted =
    national.length <= 3
      ? `(${national}`
      : national.length <= 6
        ? `(${national.slice(0, 3)}) ${national.slice(3)}`
        : `(${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`;
  return prefix ? `${prefix} ${formatted}` : formatted;
}
export const timeZoneSchema = z
  .string()
  .max(100)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, "Choose a valid time zone.");
export const detailsSchema = z.object({
  firstName: z.string().trim().min(2, "First name must be at least 2 characters.").max(100),
  lastName: z.string().trim().min(2, "Last name must be at least 2 characters.").max(100),
  email: z.string().trim().max(254).pipe(z.email("Please enter a valid email address.")),
  phone: z
    .string()
    .refine(
      (value) => /^\d{10}$/.test(normalizePhone(value)),
      "Please enter a valid 10-digit US phone number.",
    ),
  notes: z.string().trim().max(2000, "Please keep notes under 2,000 characters."),
});
export const bookingRequestSchema = detailsSchema.extend({
  slug: slugSchema,
  serviceId: z.string().min(1).max(100),
  date: dateSchema,
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  // Needed only for a stylist BlendIQ sends texts for, which the server checks.
  smsConsent: z.boolean({ error: "SMS consent is required." }),
  // Repeated on retries so the database returns the booking it already saved.
  requestKey: z.uuid().optional(),
  imageUploads: requestImageUploadsSchema.optional().default([]),
  // The visitor's, for a stylist whose own time zone isn't known yet.
  timeZone: timeZoneSchema,
});
export type BookingRequest = z.infer<typeof bookingRequestSchema>;

export function minutes(time: string): number {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}
export function timeFromMinutes(value: number): string {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}
export function displayTime(value: string): string {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}
export function displayDate(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(parseLocalDate(value));
}
export function money(price: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price);
}
/** A price that depends on the hair says so everywhere, so it's never taken for a quote. */
export function servicePrice(service: Pick<Service, "price" | "price_is_from">): string {
  return `${service.price_is_from ? "from " : ""}${money(service.price)}`;
}
/** In the stylist's order, then by name for any they haven't placed. */
export function sortServices(services: Service[]): Service[] {
  return services.toSorted(
    (a, b) => (a.position ?? Infinity) - (b.position ?? Infinity) || a.name.localeCompare(b.name),
  );
}
export function duration(value: number): string {
  return [
    value >= 60 ? `${Math.floor(value / 60)} hr${value >= 120 ? "s" : ""}` : "",
    value % 60 ? `${value % 60} min` : "",
  ]
    .filter(Boolean)
    .join(" ");
}
export function address(profile: {
  location_address?: string | null;
  location_city?: string | null;
  location_state?: string | null;
  location_zip?: string | null;
}): string {
  return [
    profile.location_address,
    [
      profile.location_city,
      [profile.location_state, profile.location_zip].filter(Boolean).join(" "),
    ]
      .filter(Boolean)
      .join(", "),
  ]
    .filter(Boolean)
    .join(", ");
}
export function wallClock(timeZone: string, now = new Date()): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (key: string) => parts.find((part) => part.type === key)!.value;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}

/**
 * The date and time at the salon, which its hours and appointments are saved in. Until the app
 * has saved the stylist's time zone, the visitor's stands in: most clients live nearby.
 */
export function salonNow(
  { time_zone }: Pick<Profile, "time_zone">,
  visitorTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  now = new Date(),
): { date: string; time: string } {
  return wallClock(time_zone ?? visitorTimeZone, now);
}

/** Dated blocks are one-time; undated recurrence uses Monday=0 through Sunday=6. */
export function scheduleBlockPeriods(date: string, blocks: ScheduleBlock[]): BusyPeriod[] {
  if (!isCalendarDate(date)) return [];
  const weekday = String((parseLocalDate(date).getDay() + 6) % 7);
  return blocks
    .filter((block) => {
      if (block.date !== null) return block.date === date;
      if (block.is_daily) return true;
      return (
        block.is_weekly && block.days_of_week?.split(",").some((day) => day.trim() === weekday)
      );
    })
    .map((block) => ({
      appointment_start_time: block.start_time,
      appointment_end_time: block.end_time,
    }));
}

export type BookingLimits = Pick<
  Profile,
  "min_notice_hours" | "max_days_ahead" | "utc_offset_minutes" | "time_zone"
>;

/** Whether "now" can be told at the salon, which limits are measured from. */
function knowsClock({ time_zone, utc_offset_minutes }: BookingLimits): boolean {
  return time_zone != null || utc_offset_minutes != null;
}

type BookingWindow = { earliest: string | null; lastDate: string | null };

/**
 * The first moment and last day a stylist takes online requests for, on their own clock. Null
 * means no limit. The database refuses anything else (enforce_online_booking_limits), so keep
 * this the same as that trigger. The UTC offset is only used until there is a time zone, and
 * without either, notice isn't enforced and there is a day to spare.
 */
export function bookingWindow(limits: BookingLimits, now = new Date()): BookingWindow {
  const { min_notice_hours: notice, max_days_ahead: days, utc_offset_minutes: offset } = limits;
  // The stylist's wall clock, written as if it were UTC so it compares with dates and times.
  let local = now.getTime() + (offset ?? 0) * 60_000;
  if (limits.time_zone) {
    const { date, time } = wallClock(limits.time_zone, now);
    local = Date.parse(`${date}T${time}:00Z`) + (now.getTime() % 60_000);
  }
  const clock = (hours: number) => new Date(local + hours * 3_600_000).toISOString();
  const known = knowsClock(limits);
  return {
    earliest: notice != null && known ? clock(notice).slice(0, 19) : null,
    lastDate: days != null ? clock((days + (known ? 0 : 1)) * 24).slice(0, 10) : null,
  };
}

/** Whether any time on this day could be inside the stylist's booking window. */
export function isBookableDate(date: string, { earliest, lastDate }: BookingWindow): boolean {
  return (!earliest || date >= earliest.slice(0, 10)) && (!lastDate || date <= lastDate);
}

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

/** The limits in a sentence, or null when there are none to mention. */
export function describeBookingLimits(limits: BookingLimits): string | null {
  const hours = knowsClock(limits) ? (limits.min_notice_hours ?? 0) : 0;
  const days = limits.max_days_ahead;
  const rules = [
    hours &&
      `at least ${hours >= 48 && hours % 24 === 0 ? plural(hours / 24, "day") : plural(hours, "hour")}`,
    days && `up to ${plural(days, "day")}`,
  ].filter(Boolean);
  return rules.length ? `Your stylist takes online requests ${rules.join(" and ")} ahead.` : null;
}

/**
 * Calendar dates stay local; appointments and schedule blocks reserve their entire duration.
 * Times outside the stylist's booking window are left out.
 */
export function availableSlots(
  date: string,
  service: Service,
  schedule: Availability[],
  busy: BusyPeriod[],
  now = {
    date: localDate(new Date()),
    time: timeFromMinutes(new Date().getHours() * 60 + new Date().getMinutes()),
  },
  limits: BookingWindow = { earliest: null, lastDate: null },
): string[] {
  if (!isCalendarDate(date) || date < now.date || !isBookableDate(date, limits)) return [];
  const weekday = (parseLocalDate(date).getDay() + 6) % 7;
  const reserved = busy.map((item) => {
    const start = minutes(item.appointment_start_time);
    const end = minutes(item.appointment_end_time);
    // A period ending at or before its start (such as 18:00–00:00) runs through midnight.
    return { start, end: end <= start ? 24 * 60 : end };
  });
  const slots = new Set<string>();
  for (const window of schedule.filter((item) => item.day_of_week === weekday)) {
    const close = minutes(window.end_at);
    for (
      let start = minutes(window.start_at);
      start + service.duration_minutes <= close;
      start += 30
    ) {
      if (date === now.date && start <= minutes(now.time)) continue;
      if (limits.earliest && `${date}T${timeFromMinutes(start)}:00` < limits.earliest) continue;
      if (
        reserved.some((item) => start < item.end && start + service.duration_minutes > item.start)
      )
        continue;
      slots.add(timeFromMinutes(start));
    }
  }
  return [...slots].sort();
}

export function bookingPayload(
  request: Pick<BookingRequest, "slug" | "date" | "time"> & ClientDetails,
  service: Service,
): BookingPayload {
  return {
    stylist_slug: request.slug,
    services: service.name,
    client_name: `${request.firstName.trim()} ${request.lastName.trim()}`,
    client_email: request.email.trim(),
    client_phone: internationalPhone(request.phone),
    appointment_date: request.date,
    appointment_start_time: request.time,
    appointment_end_time: timeFromMinutes(minutes(request.time) + service.duration_minutes),
    notes: request.notes.trim() || null,
    status: "requested",
    price: service.price,
    is_online_booking: true,
  };
}
