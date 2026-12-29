import { Skeleton } from "@/components/ui/skeleton";

/** Shown before the stylist's page is known, so it carries nobody's name. */
export default function Loading() {
  return (
    <div className="dark min-h-dvh bg-background text-foreground">
      <main className="mx-auto max-w-6xl px-5 pt-28 sm:px-8 sm:pt-32">
        <div role="status" className="space-y-6">
          <span className="sr-only">Getting your booking page ready…</span>
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-60 max-w-2xl" />
        </div>
      </main>
    </div>
  );
}
