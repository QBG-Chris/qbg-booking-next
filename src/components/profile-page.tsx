import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, Mail, Phone } from "lucide-react";
import { Portfolio } from "./portfolio";
import { PunchCards } from "./punch-cards";
import { Shell } from "./shell";
import { StylistAvatar } from "./stylist-identity";
import { StylistLocation } from "./stylist-location";
import { StylistSocialLinks } from "./stylist-social-links";
import { Badge } from "./ui/badge";
import { buttonVariants } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { Separator } from "./ui/separator";
import { bookingUnavailableMessage } from "@/lib/booking";
import { longestWord, pageWording } from "@/lib/looks";
import type { Profile, Service, SocialLink } from "@/lib/models";
import type { PortfolioPhoto } from "@/lib/portfolio";
import type { PunchCard } from "@/lib/punch-cards";
import { cn } from "@/lib/utils";

export function ProfilePage({
  profile,
  socialLinks,
  portfolio = [],
  services = [],
  punchCards = [],
}: {
  profile: Profile;
  socialLinks: SocialLink[];
  portfolio?: PortfolioPhoto[];
  /** What the portfolio's photos can book. */
  services?: Service[];
  punchCards?: PunchCard[];
}) {
  const { welcomeLine, tagline, bookLabel } = pageWording(profile);
  return (
    <Shell profile={profile}>
      <div className="grid gap-12 py-3 md:grid-cols-[1fr_380px] md:gap-20">
        <section data-slot="profile-intro" className="min-w-0">
          <Badge
            variant="secondary"
            className="mb-9 h-auto max-w-full rounded-2xl py-1 whitespace-normal"
          >
            {welcomeLine}
          </Badge>
          <StylistAvatar profile={profile} large />
          <h1
            data-slot="profile-name"
            style={{ "--longest-word": longestWord(profile.display_name) } as CSSProperties}
            className="mt-7 font-heading text-4xl font-semibold tracking-tight break-words sm:text-5xl"
          >
            {profile.display_name}
          </h1>
          <p className="mt-3 break-words text-muted-foreground">{tagline}</p>
          <StylistSocialLinks links={socialLinks} className="mt-7" />
          {profile.bio && (
            <div className="mt-9 border-t pt-7">
              <h2 className="font-semibold">About your stylist</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-8 text-muted-foreground">
                {profile.bio}
              </p>
            </div>
          )}
        </section>
        <Card className="h-fit rounded-2xl py-0">
          <CardContent className="p-6 sm:p-7">
            {profile.is_enabled ? (
              <>
                <h2 className="font-heading text-xl font-semibold tracking-tight text-balance">
                  Let’s make it a good hair day.
                </h2>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  Choose a service and find a time that fits your schedule.
                </p>
                <Link
                  href={`/book/${profile.slug}`}
                  className={cn(
                    buttonVariants(),
                    "mt-6 h-auto min-h-11 w-full justify-between px-4 py-2 text-left whitespace-normal",
                  )}
                >
                  <span className="min-w-0 break-words">{bookLabel}</span>
                  <ArrowRight className="size-4" />
                </Link>
                <PunchCards cards={punchCards} />
              </>
            ) : (
              <p className="text-sm leading-7 font-medium">{bookingUnavailableMessage}</p>
            )}
            <Separator className="my-7" />
            <h2 className="mb-6 text-sm font-semibold">Contact & location</h2>
            <div className="space-y-6 text-sm">
              {profile.phone && (
                <div className="flex gap-3">
                  <Phone className="mt-1 size-4 shrink-0 text-primary" />
                  <div>
                    <p className="mb-1 text-xs text-muted-foreground">Phone</p>
                    <a
                      className="break-all hover:underline"
                      href={`tel:${profile.phone.replace(/[^+\d]/g, "")}`}
                    >
                      {profile.phone}
                    </a>
                  </div>
                </div>
              )}
              {profile.email && (
                <div className="flex gap-3">
                  <Mail className="mt-1 size-4 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="mb-1 text-xs text-muted-foreground">Email</p>
                    <a className="break-all hover:underline" href={`mailto:${profile.email}`}>
                      {profile.email}
                    </a>
                  </div>
                </div>
              )}
              <StylistLocation profile={profile} />
            </div>
          </CardContent>
        </Card>
      </div>
      <Portfolio profile={profile} photos={portfolio} services={services} />
    </Shell>
  );
}
