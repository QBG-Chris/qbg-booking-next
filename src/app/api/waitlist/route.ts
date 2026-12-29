import { NextRequest, NextResponse } from "next/server";
import { bookingUnavailableMessage } from "@/lib/booking";
import { getProfile, getServices, joinWaitlist } from "@/lib/server/repository";
import { isWaitlistDate, waitlistEntry, waitlistRequestSchema } from "@/lib/waitlist";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a valid waitlist request." }, { status: 400 });
  }
  const parsed = waitlistRequestSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const input = parsed.data;
  try {
    const profile = await getProfile(input.slug);
    if (!profile)
      return NextResponse.json({ error: "This stylist is no longer available." }, { status: 404 });
    if (!profile.is_enabled)
      return NextResponse.json({ error: bookingUnavailableMessage }, { status: 409 });
    if (!profile.takes_waitlist)
      return NextResponse.json(
        { error: "This stylist isn’t taking a waitlist right now. Please try another day." },
        { status: 409 },
      );
    if (!isWaitlistDate(input.date, profile.time_zone ?? input.timeZone))
      return NextResponse.json({ error: "Choose an upcoming date." }, { status: 400 });
    const service = (await getServices(input.slug)).find((item) => item.id === input.serviceId);
    if (!service)
      return NextResponse.json(
        { error: "This service is no longer available. Please choose another." },
        { status: 404 },
      );
    await joinWaitlist(
      input.slug,
      waitlistEntry(input, service),
      input.requestKey,
      profile.texts_waitlist && input.textConsent,
    );
    return NextResponse.json(
      { ok: true },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "You couldn’t be added to the waitlist. Please try again." },
      { status: 503 },
    );
  }
}
