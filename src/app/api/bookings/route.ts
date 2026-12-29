import { NextRequest, NextResponse } from "next/server";
import {
  availableSlots,
  BookingRequestConflict,
  BookingTimeUnavailable,
  bookingPayload,
  bookingRequestSchema,
  bookingUnavailableMessage,
  bookingWindow,
  salonNow,
  timeUnavailableMessage,
} from "@/lib/booking";
import { checkRequestImageStorage, createImageUploadToken } from "@/lib/server/request-images";
import {
  createBooking,
  getAvailability,
  getBusyPeriods,
  getProfile,
  getServices,
} from "@/lib/server/repository";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a valid booking request." }, { status: 400 });
  }
  const parsed = bookingRequestSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const input = parsed.data;
  try {
    const profile = await getProfile(input.slug);
    if (!profile)
      return NextResponse.json({ error: "This stylist is no longer available." }, { status: 404 });
    if (!profile.is_enabled)
      return NextResponse.json({ error: bookingUnavailableMessage }, { status: 409 });
    if (profile.sends_texts && !input.smsConsent)
      return NextResponse.json({ error: "SMS consent is required." }, { status: 400 });

    const [services, schedule, busy] = await Promise.all([
      getServices(input.slug),
      getAvailability(input.slug),
      getBusyPeriods(input.slug, input.date),
    ]);
    const service = services.find((item) => item.id === input.serviceId);
    if (!service)
      return NextResponse.json(
        { error: "This service is no longer available. Please choose another." },
        { status: 404 },
      );
    if (
      !availableSlots(
        input.date,
        service,
        schedule,
        busy,
        salonNow(profile, input.timeZone),
        bookingWindow(profile),
      ).includes(input.time)
    ) {
      return NextResponse.json({ error: timeUnavailableMessage }, { status: 409 });
    }
    if (input.imageUploads.length) {
      try {
        await checkRequestImageStorage();
      } catch {
        return NextResponse.json(
          {
            error:
              "Photo uploads are unavailable right now. Please try again, or remove the photos to send your booking.",
          },
          { status: 503 },
        );
      }
    }
    const booking = bookingPayload(input, service);
    const id = await createBooking(
      booking,
      { firstName: input.firstName, lastName: input.lastName, smsConsent: input.smsConsent },
      // Clients from before request keys existed still get a single, unretried save.
      input.requestKey ?? crypto.randomUUID(),
    );
    return NextResponse.json(
      {
        id,
        booking,
        stylist: profile,
        service,
        ...(input.imageUploads.length && {
          imageUploadToken: createImageUploadToken(id, input.imageUploads),
        }),
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof BookingRequestConflict || error instanceof BookingTimeUnavailable)
      return NextResponse.json({ error: error.message }, { status: 409 });
    return NextResponse.json(
      { error: "Your request couldn’t be sent. Please try again." },
      { status: 503 },
    );
  }
}
