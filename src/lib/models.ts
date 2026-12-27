import { z } from "zod";
import type { RequestImageRecord } from "./request-images";

export const slugSchema = z
  .string()
  .min(2, "Enter a booking name such as jane-doe.")
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Enter a booking name such as jane-doe.");

/** Links like jane-doe usually spell a name, so they stand in until the stylist saves one. */
function nameFromSlug(slug: string): string {
  return slug.replace(
    /(^|-)([a-z0-9])/g,
    (_, dash, letter) => (dash && " ") + letter.toUpperCase(),
  );
}

const profileRowSchema = z.object({
  id: z.coerce.string(),
  slug: slugSchema,
  // The app creates a profile with its link, before the stylist fills in anything else.
  display_name: z.string().trim().nullish(),
  is_enabled: z
    .boolean()
    .nullish()
    .transform((enabled) => enabled === true),
  bio: z.string().nullish(),
  avatar_url: z.string().nullish(),
  phone: z.string().nullish(),
  email: z.string().nullish(),
  location_address: z.string().nullish(),
  location_city: z.string().nullish(),
  location_state: z.string().nullish(),
  location_zip: z.string().nullish(),
  theme: z.enum(["light", "dark"]).catch("dark"),
  accent_color: z
    .string()
    .trim()
    .regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i)
    .nullish()
    .catch(null),
  // How soon and how far ahead clients can book online; null means no limit.
  min_notice_hours: z.number().int().nonnegative().nullish(),
  max_days_ahead: z.number().int().positive().nullish(),
  utc_offset_minutes: z.number().int().nullish(),
  // From the stylist's private settings; getProfile adds it.
  time_zone: z.string().nullish(),
});
export const profileSchema = profileRowSchema.transform((row) => ({
  ...row,
  display_name: row.display_name || nameFromSlug(row.slug),
}));
export const serviceSchema = z.object({
  id: z.coerce.string(),
  slug: z.coerce.string(),
  name: z.string(),
  category: z.string().nullish(),
  description: z.string().nullish(),
  duration_minutes: z.coerce.number().int().positive(),
  price: z.coerce.number().nonnegative(),
  image_url: z.string().nullish(),
  is_active: z.boolean().default(true),
});
export const availabilitySchema = z.object({
  exception_id: z.coerce.number(),
  stylist_slug: z.string(),
  day_of_week: z.number().int().min(0).max(6),
  start_at: z.string(),
  end_at: z.string(),
});
export const busyPeriodSchema = z.object({
  appointment_start_time: z.string(),
  appointment_end_time: z.string(),
});
export const scheduleBlockSchema = z.object({
  date: z.iso.date().nullable(),
  start_time: z.string(),
  end_time: z.string(),
  is_daily: z.boolean().nullable(),
  is_weekly: z.boolean().nullable(),
  days_of_week: z.string().nullable(),
});

export type Profile = z.infer<typeof profileSchema>;
export type SocialLink = {
  id: string;
  platform: string;
  url: string;
};
export type Service = z.infer<typeof serviceSchema>;
export type Availability = z.infer<typeof availabilitySchema>;
export type BusyPeriod = z.infer<typeof busyPeriodSchema>;
export type ScheduleBlock = z.infer<typeof scheduleBlockSchema>;
export type ClientDetails = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  notes: string;
};
export type BookingPayload = {
  stylist_slug: string;
  services: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  appointment_date: string;
  appointment_start_time: string;
  appointment_end_time: string;
  notes: string | null;
  status: "requested";
  price: number;
  is_online_booking: true;
};
export type Receipt = {
  id: string;
  booking: BookingPayload;
  stylist: Profile;
  service: Service;
  images?: RequestImageRecord[];
};
