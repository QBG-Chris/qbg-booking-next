import Link from "next/link";
import { ArrowLeft, Scissors } from "lucide-react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";
import type { Profile } from "@/lib/models";
import { profileAppearance } from "@/lib/theme";

export function Shell({
  children,
  onBack,
  className,
  profile,
}: {
  children: React.ReactNode;
  onBack?: () => void;
  className?: string;
  profile?: Profile;
}) {
  const { theme, look, style } = profileAppearance(profile);
  return (
    <div
      data-theme={theme}
      data-look={look}
      className={cn(theme, "min-h-dvh bg-background text-foreground")}
      style={style}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-card focus:p-3"
      >
        Skip to content
      </a>
      <header data-slot="page-header" className="border-b bg-card">
        <div className="mx-auto flex min-h-20 max-w-6xl items-center gap-3 px-5 sm:px-8">
          {onBack ? (
            <Button variant="ghost" size="icon" aria-label="Back" onClick={onBack}>
              <ArrowLeft />
            </Button>
          ) : null}
          {profile ? <StylistBrand profile={profile} /> : <BlendIQBrand />}
          <div className="ml-auto flex shrink-0 items-center gap-3">
            <Badge variant="outline" className="hidden sm:inline-flex">
              Online booking
            </Badge>
          </div>
        </div>
      </header>
      {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && (
        <div className="border-b bg-secondary px-5 py-2 text-center text-xs text-secondary-foreground">
          Demo preview · Sample appointments only. No booking requests are sent.
        </div>
      )}
      <main id="main" className={cn("mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12", className)}>
        {children}
        {profile && !profile.hide_blendiq_credit && (
          <p className="mt-14 text-center text-xs text-muted-foreground">
            Powered by{" "}
            <a
              href="https://quantumbeautygroup.com/blend-iq"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline-offset-4 hover:text-foreground hover:underline"
            >
              BlendIQ<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        )}
      </main>
    </div>
  );
}

function BlendIQBrand() {
  return (
    <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="BlendIQ home">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <Scissors className="size-5" />
      </span>
      <span className="text-xl font-bold tracking-tight">
        BlendIQ<span className="text-primary">.</span>
      </span>
    </Link>
  );
}

/** The page is the stylist's, so their logo or name goes where BlendIQ's would. */
function StylistBrand({ profile }: { profile: Profile }) {
  return (
    <Link href={`/${profile.slug}`} className="flex min-h-11 min-w-0 items-center rounded-lg">
      {profile.logo_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- Any size or shape, already resized by the app.
        <img
          src={profile.logo_url}
          alt={profile.display_name}
          className="h-12 max-w-52 object-contain object-left"
        />
      ) : (
        <span className="line-clamp-2 font-heading text-xl leading-tight font-bold tracking-tight break-words">
          {profile.display_name}
        </span>
      )}
    </Link>
  );
}

export function Heading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-7">
      {eyebrow && (
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          {eyebrow}
        </p>
      )}
      <h1
        tabIndex={-1}
        className="font-heading text-3xl leading-tight font-semibold tracking-tight outline-none sm:text-4xl"
      >
        {title}
      </h1>
      {subtitle && (
        <p className="mt-3 max-w-xl text-sm leading-7 text-muted-foreground">{subtitle}</p>
      )}
    </div>
  );
}
