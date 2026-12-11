import "server-only";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  availabilitySchema,
  busyPeriodSchema,
  profileSchema,
  scheduleBlockSchema,
  serviceSchema,
  type BookingPayload,
  type SocialLink,
} from "../models";
import { BookingRequestConflict, scheduleBlockPeriods } from "../booking";
import type { WaitlistEntry } from "../waitlist";
import {
  demoAvailability,
  demoProfile,
  demoScheduleBlocks,
  demoServices,
  demoSocialLinks,
} from "../demo";

export const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key)
    throw new Error(
      "Add your Supabase settings to .env.local, or run npm run dev:demo to preview with sample data.",
    );
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * Private settings and booking requests stay behind the server; anonymous RLS reads can
 * silently return [], and anonymous visitors can't write a stylist's identities.
 */
function privilegedDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || key === process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    console.error(
      "[booking] Bookings and private settings require SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY. Configure a server-only key and restart Next.js.",
    );
    throw new Error("We couldn’t load the stylist’s settings. Please try again.");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function publicProfileOwner(slug: string) {
  const { data, error } = await database()
    .from("BookingProfiles")
    .select("user_id")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error("We couldn’t load this stylist. Please try again.");
  return data ? z.object({ user_id: z.string().min(1) }).parse(data).user_id : null;
}

// Memoized per server render so metadata and the page share one profile read.
export const getProfile = cache(async (slug: string) => {
  if (isDemo) return slug === demoProfile.slug ? demoProfile : null;
  const client = database();
  const { data, error } = await client
    .from("BookingProfiles")
    .select(
      "id,slug,display_name,is_enabled,bio,avatar_url,phone,email,location_address,location_city,location_state,location_zip,theme,accent_color",
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error("We couldn’t load this stylist. Please try again.");
  if (!data) return null;
  const profile = profileSchema.parse(data);
  // Existing profiles store a path in the BookingProfiles storage bucket.
  if (profile.avatar_url && !/^https?:\/\//i.test(profile.avatar_url)) {
    profile.avatar_url = client.storage
      .from("BookingProfiles")
      .getPublicUrl(profile.avatar_url).data.publicUrl;
  }
  return profile;
});
export async function getServices(slug: string) {
  if (isDemo) return slug === demoProfile.slug ? demoServices : [];
  const { data, error } = await database()
    .from("BookingServices")
    // Some existing installations omit optional fields such as image_url.
    // Parse and strip the returned row instead of selecting absent columns.
    .select()
    .eq("slug", slug)
    .eq("is_active", true)
    .order("name");
  if (error) throw new Error("We couldn’t load the services. Please try again.");
  return z.array(serviceSchema).parse(data);
}

const socialLinkRowSchema = z.object({
  social_id: z.union([z.string().min(1), z.number()]).transform(String),
  link: z
    .string()
    .trim()
    .pipe(z.url({ protocol: /^https?$/ })),
  platform: z.object({ name: z.string().trim().min(1) }),
});

export const getSocialLinks = cache(async (slug: string): Promise<SocialLink[]> => {
  if (isDemo) return slug === demoProfile.slug ? demoSocialLinks : [];
  try {
    // Establish public access before using privileged reads of the stylist's settings.
    const userId = await publicProfileOwner(slug);
    if (!userId) return [];
    const { data, error, status } = await privilegedDatabase()
      .from("SocialLinks")
      .select("social_id,link,platform:SocialPlatforms!platform_id(name)")
      .eq("stylist_slug", slug)
      .eq("user_id", userId)
      .order("social_id");
    if (error) {
      console.error("[booking] Social links lookup failed.", { code: error.code, status });
      return [];
    }
    // Return only safe public destinations, never the underlying private records.
    return (data ?? []).flatMap((row) => {
      const parsed = socialLinkRowSchema.safeParse(row);
      return parsed.success
        ? [
            {
              id: parsed.data.social_id,
              platform: parsed.data.platform.name,
              url: parsed.data.link,
            },
          ]
        : [];
    });
  } catch {
    // Social profiles are optional and must not prevent clients from booking.
    console.error("[booking] Social links lookup failed. Check the server configuration.");
    return [];
  }
});

export async function getAvailability(slug: string) {
  if (isDemo) return slug === demoProfile.slug ? demoAvailability : [];
  const { data, error } = await database()
    .from("Availability")
    .select("exception_id,stylist_slug,day_of_week,start_at,end_at")
    .eq("stylist_slug", slug)
    .order("day_of_week");
  if (error) throw new Error("We couldn’t load the schedule. Please try again.");
  return z.array(availabilitySchema).parse(data);
}
export async function getBusyPeriods(slug: string, date: string) {
  if (isDemo)
    return [
      { appointment_start_time: "09:00:00", appointment_end_time: "10:00:00" },
      ...scheduleBlockPeriods(date, demoScheduleBlocks),
    ];
  // Appointments and ScheduleBlocks are private to the stylist; only times leave the server.
  const privileged = privilegedDatabase();
  const [appointments, owner] = await Promise.all([
    privileged
      .from("Appointments")
      .select("appointment_start_time,appointment_end_time")
      .eq("stylist_slug", slug)
      .eq("appointment_date", date)
      .neq("status", "cancelled"),
    // ScheduleBlocks belongs to the stylist's user, not the booking profile's id.
    publicProfileOwner(slug),
  ]);
  if (appointments.error || !owner)
    throw new Error("We couldn’t check availability. Please try again.");
  const { data, error } = await privileged
    .from("ScheduleBlocks")
    .select("date,start_time,end_time,is_daily,is_weekly,days_of_week")
    .eq("user_id", owner)
    .or(`date.eq.${date},and(date.is.null,or(is_daily.eq.true,is_weekly.eq.true))`);
  if (error) throw new Error("We couldn’t check availability. Please try again.");
  return [
    ...z.array(busyPeriodSchema).parse(appointments.data),
    ...scheduleBlockPeriods(date, z.array(scheduleBlockSchema).parse(data)),
  ];
}
export type BookingRequester = {
  firstName: string;
  lastName: string;
  /** The requester's own opt-in to texts; entering a phone number is not consent. */
  smsConsent: boolean;
};

/**
 * Saves the requester's identity (reused or new, with its contact, preference and SMS
 * consent rows) and the linked appointment in one transaction. Retrying with the same
 * request key returns the appointment already saved. Nothing here sends texts.
 */
export async function createBooking(
  payload: BookingPayload,
  requester: BookingRequester,
  requestKey: string,
): Promise<string> {
  if (isDemo) return `demo-${requestKey}`;
  const { data, error, status } = await privilegedDatabase().rpc("request_online_booking", {
    p_request_key: requestKey,
    p_request: {
      stylist_slug: payload.stylist_slug,
      first_name: requester.firstName,
      last_name: requester.lastName,
      phone: payload.client_phone || null,
      email: payload.client_email || null,
      sms_consent: requester.smsConsent,
      services: payload.services,
      appointment_date: payload.appointment_date,
      appointment_start_time: payload.appointment_start_time,
      appointment_end_time: payload.appointment_end_time,
      notes: payload.notes,
      price: payload.price,
    },
  });
  if (error) {
    // Database details can contain client data, so log only the failure code and status.
    console.error("[booking] Booking request failed.", { code: error.code, status });
    if (error.code === "PT409") throw new BookingRequestConflict();
    throw new Error("Your request couldn’t be sent. Please try again.");
  }
  // The existing database uses appointment_id; receipts expose it as id.
  return z
    .union([z.number().int().positive(), z.string().regex(/^\d+$/)])
    .transform(String)
    .parse(data);
}

/**
 * Adds someone to the stylist's private waitlist. They become a client only when the stylist
 * books them. Retrying with the same key, or joining again for the same day, adds nothing.
 */
export async function joinWaitlist(slug: string, entry: WaitlistEntry, requestKey: string) {
  if (isDemo) return;
  const failed = new Error("You couldn’t be added to the waitlist. Please try again.");
  const owner = await publicProfileOwner(slug);
  if (!owner) throw failed;
  const waitlist = () => privilegedDatabase().from("Waitlist");
  const existing = await waitlist()
    .select("waitlist_id", { count: "exact", head: true })
    .eq("user_id", owner)
    .eq("client_phone", entry.client_phone)
    .eq("earliest_date", entry.earliest_date)
    .neq("status", "booked");
  if (!existing.error && existing.count) return;
  const { error, status } = await waitlist().insert({
    ...entry,
    user_id: owner,
    source: "online",
    request_key: requestKey,
  });
  // 23505: this request key was already saved by an attempt whose response was lost.
  if (!error || error.code === "23505") return;
  // Database details can contain client data, so log only the failure code and status.
  console.error("[waitlist] Joining failed.", { code: error.code, status });
  throw failed;
}
