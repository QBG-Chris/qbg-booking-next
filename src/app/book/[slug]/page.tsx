import { notFound } from "next/navigation";
import { BookingFlow } from "@/components/booking/booking-flow";
import { ProfilePage } from "@/components/profile-page";
import { bookingUnavailableMessage } from "@/lib/booking";
import { portfolioNote, portfolioService, portfolioTitle } from "@/lib/portfolio";
import {
  getAvailability,
  getPortfolio,
  getProfile,
  getServices,
  getSocialLinks,
} from "@/lib/server/repository";
import { slugSchema } from "@/lib/models";
import type { Metadata } from "next";
import { stylistMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!slugSchema.safeParse(slug).success) return {};
  const profile = await getProfile(slug);
  if (!profile) return {};
  return stylistMetadata(profile, {
    title: profile.is_enabled ? `Book with ${profile.display_name}` : profile.display_name,
    fallbackDescription: profile.is_enabled
      ? `Choose a service and time to book with ${profile.display_name}.`
      : bookingUnavailableMessage,
  });
}

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ photo?: string | string[] }>;
}) {
  const [{ slug }, { photo: photoId }] = await Promise.all([params, searchParams]);
  if (!slugSchema.safeParse(slug).success) notFound();
  const profile = await getProfile(slug);
  if (!profile) notFound();
  const socialLinksPromise = getSocialLinks(slug);
  if (!profile.is_enabled)
    return <ProfilePage profile={profile} socialLinks={await socialLinksPromise} />;

  const [services, schedule, socialLinks, portfolio] = await Promise.all([
    getServices(slug),
    getAvailability(slug),
    socialLinksPromise,
    photoId ? getPortfolio(slug) : [],
  ]);
  // From "Book this look". A photo that has come down since starts an ordinary booking.
  const photo = portfolio.find(({ id }) => id === photoId);
  const service = photo && portfolioService(photo, services);
  return (
    <BookingFlow
      key={`${slug}-${photo?.id}`}
      profile={profile}
      services={services}
      schedule={schedule}
      socialLinks={socialLinks}
      inspiration={
        photo && {
          image: photo.after,
          title: portfolioTitle(photo, service),
          note: portfolioNote(photo, service),
          service,
        }
      }
    />
  );
}
