"use client";

import { useRef, useState } from "react";
import { BellRing, CheckCircle2 } from "lucide-react";
import { PrivacyLink } from "@/components/privacy-link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { displayDate } from "@/lib/booking";
import type { ClientDetails, Profile, Service } from "@/lib/models";
import {
  waitlistDetailsSchema,
  waitlistFlexibility,
  waitlistHours,
  type WaitlistHours,
} from "@/lib/waitlist";
import type { DetailErrors } from "./details-form";
import { PhoneInput } from "./phone-input";

const textFields = [
  { key: "firstName", label: "First name", autoComplete: "given-name", type: "text" },
  { key: "lastName", label: "Last name", autoComplete: "family-name", type: "text" },
  { key: "email", label: "Email", autoComplete: "email", type: "email" },
  { key: "phone", label: "Phone number", autoComplete: "tel", type: "tel" },
] as const;

const selectClassName =
  "h-11 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Asks to hear about an opening on a full day. Details carry over to a booking. */
export function WaitlistForm({
  profile,
  service,
  date,
  details,
  onDetails,
}: {
  profile: Profile;
  service: Service;
  date: string;
  details: ClientDetails;
  onDetails: (details: ClientDetails) => void;
}) {
  const [open, setOpen] = useState(false);
  const [joined, setJoined] = useState(false);
  const [sending, setSending] = useState(false);
  const [flexibleDays, setFlexibleDays] = useState(0);
  const [hours, setHours] = useState<WaitlistHours>("any");
  const [textConsent, setTextConsent] = useState(false);
  const [errors, setErrors] = useState<DetailErrors>({});
  const [error, setError] = useState("");
  // Identifies this request across retries, so a retry can't add them twice.
  const requestKey = useRef<string | undefined>(undefined);

  function change(key: keyof ClientDetails, value: string) {
    onDetails({ ...details, [key]: value });
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  async function join() {
    if (sending) return;
    const parsed = waitlistDetailsSchema.safeParse(details);
    if (!parsed.success) {
      const next: DetailErrors = {};
      for (const issue of parsed.error.issues)
        next[issue.path[0] as keyof ClientDetails] ??= issue.message;
      setErrors(next);
      const first = `waitlist-${Object.keys(next)[0]}`;
      requestAnimationFrame(() => document.getElementById(first)?.focus());
      return;
    }
    setSending(true);
    setError("");
    try {
      requestKey.current ??= crypto.randomUUID();
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          slug: profile.slug,
          serviceId: service.id,
          date,
          flexibleDays,
          hours,
          textConsent,
          requestKey: requestKey.current,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setJoined(true);
    } catch (failure) {
      setError(
        (failure instanceof Error && failure.message) ||
          "You couldn’t be added to the waitlist. Please try again.",
      );
    } finally {
      setSending(false);
    }
  }

  if (joined)
    return (
      <Alert role="status">
        <CheckCircle2 />
        <AlertTitle>You’re on the waitlist</AlertTitle>
        <AlertDescription>
          {profile.texts_waitlist && textConsent
            ? "You’ll get a text if a time that suits you opens up. "
            : `${profile.display_name} will contact you if a time opens up. `}
          This isn’t a booking yet.
        </AlertDescription>
      </Alert>
    );
  if (!open)
    return (
      <Button variant="outline" className="h-11 w-full" onClick={() => setOpen(true)}>
        <BellRing />
        Join the waitlist
      </Button>
    );
  return (
    <Card className="rounded-xl py-0">
      <CardContent className="p-5 sm:p-6">
        <form
          noValidate
          aria-label="Join the waitlist"
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            void join();
          }}
        >
          <div>
            <h3 className="font-semibold">Join the waitlist</h3>
            <p className="mt-1 text-xs leading-6 text-muted-foreground">
              {service.name}, {displayDate(date)}
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="waitlist-days">Which days work?</Label>
              <select
                id="waitlist-days"
                className={selectClassName}
                value={flexibleDays}
                onChange={(event) => setFlexibleDays(Number(event.target.value))}
              >
                {waitlistFlexibility.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="waitlist-hours">What time of day?</Label>
              <select
                id="waitlist-hours"
                className={selectClassName}
                value={hours}
                onChange={(event) => setHours(event.target.value as WaitlistHours)}
              >
                {Object.entries(waitlistHours).map(([value, option]) => (
                  <option key={value} value={value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            {textFields.map((field) => {
              const id = `waitlist-${field.key}`;
              const props = {
                id,
                name: field.key,
                value: details[field.key],
                autoComplete: field.autoComplete,
                required: true,
                maxLength: field.key === "email" ? 254 : 100,
                "aria-invalid": !!errors[field.key],
                "aria-describedby": errors[field.key] ? `${id}-error` : undefined,
                className: "h-11",
              };
              return (
                <div className="space-y-2" key={field.key}>
                  <Label htmlFor={id}>{field.label}</Label>
                  {field.key === "phone" ? (
                    <PhoneInput {...props} onChange={(value) => change("phone", value)} />
                  ) : (
                    <Input
                      {...props}
                      type={field.type}
                      onChange={(event) => change(field.key, event.target.value)}
                    />
                  )}
                  {errors[field.key] && (
                    <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
                      {errors[field.key]}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <div className="space-y-2">
            <Label htmlFor="waitlist-notes">
              Anything else?
              <span className="text-xs font-normal text-muted-foreground">Optional</span>
            </Label>
            <Textarea
              id="waitlist-notes"
              name="notes"
              rows={3}
              maxLength={1000}
              value={details.notes}
              onChange={(event) => change("notes", event.target.value)}
              aria-invalid={!!errors.notes}
              aria-describedby={errors.notes ? "waitlist-notes-error" : undefined}
            />
            {errors.notes && (
              <p id="waitlist-notes-error" role="alert" className="text-xs text-destructive">
                {errors.notes}
              </p>
            )}
          </div>
          {profile.texts_waitlist && (
            <div className="flex items-start gap-3">
              <Checkbox
                id="waitlist-texts"
                checked={textConsent}
                onCheckedChange={(checked) => setTextConsent(checked === true)}
                disabled={sending}
                aria-describedby="waitlist-texts-terms"
                className="mt-1 size-5"
              />
              <div>
                <Label htmlFor="waitlist-texts" className="cursor-pointer text-sm leading-6">
                  Text me when a time opens up
                  <span className="text-xs font-normal text-muted-foreground">Optional</span>
                </Label>
                {/* Carrier (A2P 10DLC) review expects sender, purpose, frequency, rates, and opt-out. */}
                <p
                  id="waitlist-texts-terms"
                  className="mt-2 text-xs leading-6 text-muted-foreground"
                >
                  By checking this box, you agree to receive automated text messages about openings
                  from {profile.display_name} through BlendIQ at the phone number you provided.
                  Message frequency varies. Message and data rates may apply. Reply STOP to opt out
                  or HELP for help. You can join without agreeing. <PrivacyLink />
                </p>
              </div>
            </div>
          )}
          <p className="text-xs leading-6 text-muted-foreground">
            Your stylist may {profile.texts_waitlist && "also "}call, text or email you about an
            opening. {!profile.texts_waitlist && <PrivacyLink />}
          </p>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Button type="submit" className="h-11 w-full" disabled={sending}>
            {sending ? "Joining…" : "Join the waitlist"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
