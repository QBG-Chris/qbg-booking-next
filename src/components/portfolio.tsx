"use client";

import { useState } from "react";
import Link from "next/link";
import { BeforeAfter } from "./before-after";
import { Button, buttonVariants } from "./ui/button";
import { Card } from "./ui/card";
import { duration, servicePrice } from "@/lib/booking";
import type { Profile, Service } from "@/lib/models";
import { portfolioService, portfolioTitle, type PortfolioPhoto } from "@/lib/portfolio";
import { cn } from "@/lib/utils";

const firstShown = 6;

/** The stylist's work. Each photo books the service that made it. */
export function Portfolio({
  profile,
  photos,
  services,
}: {
  profile: Profile;
  photos: PortfolioPhoto[];
  services: Service[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  if (!photos.length) return null;
  const shown = isOpen ? photos : photos.slice(0, firstShown);

  return (
    <section aria-labelledby="portfolio-title" className="mt-14 border-t pt-10 sm:mt-16 sm:pt-12">
      <h2
        id="portfolio-title"
        className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl"
      >
        Recent work
      </h2>
      <ul className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((photo) => {
          const service = portfolioService(photo, services);
          const title = portfolioTitle(photo, service);
          return (
            <li key={photo.id} className="min-w-0">
              <Card className="h-full gap-0 rounded-2xl py-0">
                {photo.before ? (
                  <BeforeAfter
                    before={photo.before}
                    after={photo.after}
                    title={title}
                    className="aspect-4/5"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- The app has already resized it.
                  <img
                    src={photo.after}
                    alt={title}
                    loading="lazy"
                    className="aspect-4/5 w-full object-cover"
                  />
                )}
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-semibold break-words">{title}</h3>
                  {service && (
                    <p className="mt-1 text-xs leading-6 text-muted-foreground">
                      {[
                        service.name !== title && service.name,
                        duration(service.duration_minutes),
                        servicePrice(service),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  {profile.is_enabled && (
                    <div className="mt-auto pt-4">
                      <Link
                        href={`/book/${profile.slug}?photo=${photo.id}`}
                        aria-label={`Book this look: ${title}`}
                        className={cn(buttonVariants(), "h-11 w-full")}
                      >
                        Book this look
                      </Link>
                    </div>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      {photos.length > shown.length && (
        <Button
          variant="outline"
          className="mx-auto mt-8 flex h-11 px-6"
          onClick={() => setIsOpen(true)}
        >
          Show all {photos.length}
        </Button>
      )}
    </section>
  );
}
