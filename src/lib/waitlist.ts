import { z } from "zod";
import {
  dateSchema,
  detailsSchema,
  internationalPhone,
  localDate,
  parseLocalDate,
  timeZoneSchema,
  wallClock,
} from "./booking";
import { slugSchema, type Service } from "./models";

/** How many days after the chosen one would also work. */
export const waitlistFlexibility = [
  { value: 0, label: "Only this day" },
  { value: 14, label: "Any day in the next 2 weeks" },
  { value: 28, label: "Any day in the next 4 weeks" },
] as const;

/** Hours they'd like to start from and finish by, in the stylist's local time. */
export const waitlistHours = {
  any: { label: "Any time", from: null, until: null },
  morning: { label: "Morning", from: null, until: "12:00" },
  afternoon: { label: "Afternoon", from: "12:00", until: "17:00" },
  evening: { label: "Evening", from: "17:00", until: null },
} as const;
export type WaitlistHours = keyof typeof waitlistHours;

export const waitlistDetailsSchema = detailsSchema.extend({
  notes: z.string().trim().max(1000, "Please keep notes under 1,000 characters."),
});

export const waitlistRequestSchema = waitlistDetailsSchema.extend({
  slug: slugSchema,
  serviceId: z.string().min(1).max(100),
  date: dateSchema,
  flexibleDays: z.union(waitlistFlexibility.map((option) => z.literal(option.value))),
  hours: z.enum(Object.keys(waitlistHours) as [WaitlistHours, ...WaitlistHours[]]),
  // Agreeing to texts about openings. Leaving it out is no.
  textConsent: z.boolean().default(false),
  // Repeated on retries so one person isn't added twice.
  requestKey: z.uuid(),
  // The visitor's, for a stylist whose own time zone isn't known yet.
  timeZone: timeZoneSchema,
});
export type WaitlistRequest = z.infer<typeof waitlistRequestSchema>;

/** The columns of the stylist's private Waitlist table this site fills in. */
export type WaitlistEntry = {
  client_name: string;
  client_phone: string;
  client_email: string;
  services: string;
  duration_minutes: number;
  earliest_date: string;
  latest_date: string;
  earliest_time: string | null;
  latest_time: string | null;
  notes: string | null;
};

function addDays(date: string, days: number): string {
  const day = parseLocalDate(date);
  day.setDate(day.getDate() + days);
  return localDate(day);
}

export function waitlistEntry(request: WaitlistRequest, service: Service): WaitlistEntry {
  const hours = waitlistHours[request.hours];
  return {
    client_name: `${request.firstName} ${request.lastName}`,
    client_phone: internationalPhone(request.phone),
    client_email: request.email,
    services: service.name,
    duration_minutes: service.duration_minutes,
    earliest_date: request.date,
    latest_date: addDays(request.date, request.flexibleDays),
    earliest_time: hours.from,
    latest_time: hours.until,
    notes: request.notes || null,
  };
}

/** From today, in the salon's time zone, to a year ahead. */
export function isWaitlistDate(date: string, timeZone: string, now = new Date()): boolean {
  const today = wallClock(timeZone, now).date;
  return date >= today && date <= addDays(today, 366);
}
