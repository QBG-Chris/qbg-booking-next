"use client";

import {
  CalendarDays,
  Info,
  LoaderCircle,
  MapPin,
  NotebookPen,
  Phone,
  Scissors,
  User,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PrivacyLink } from "@/components/privacy-link";
import { StylistIdentity } from "@/components/stylist-identity";
import { Detail } from "./appointment-overview";
import { address, displayDate, displayTime, duration, money, servicePrice } from "@/lib/booking";
import type { ClientDetails, Profile, Service } from "@/lib/models";
import type { RequestImageFiles } from "@/lib/request-images";
import { RequestImagePreviews } from "./request-image-upload";

export function Review({
  profile,
  service,
  date,
  time,
  details,
  consent,
  submitting,
  error,
  onConsent,
  onEdit,
  onConfirm,
  onChangeTime,
  images,
  bookingSent,
  onSkipPhotos,
}: {
  profile: Profile;
  service: Service;
  date: string;
  time: string;
  details: ClientDetails;
  consent: boolean;
  submitting: boolean;
  error: string;
  onConsent: (value: boolean) => void;
  onEdit: () => void;
  onConfirm: () => void;
  onChangeTime: () => void;
  images: RequestImageFiles;
  bookingSent: boolean;
  onSkipPhotos: () => void;
}) {
  return (
    <div className="space-y-6">
      <Card className="rounded-xl py-0">
        <CardContent className="p-6">
          <StylistIdentity profile={profile} />
          <div className="mt-6 space-y-5">
            {address(profile) && <Detail icon={MapPin} label="Location" value={address(profile)} />}
            <Separator />
            <Detail
              icon={Scissors}
              label="Service"
              value={service.name}
              subtitle={`${duration(service.duration_minutes)} · ${servicePrice(service)}`}
            />
            <Detail
              icon={CalendarDays}
              label="Date & time"
              value={displayDate(date)}
              subtitle={displayTime(time)}
            />
            <Separator />
            <Detail
              icon={User}
              label="Client"
              value={`${details.firstName.trim()} ${details.lastName.trim()}`}
              subtitle={details.email}
            />
            <Detail icon={Phone} label="Phone" value={details.phone} />
            {details.notes.trim() && (
              <Detail icon={NotebookPen} label="Notes" value={details.notes.trim()} />
            )}
            <RequestImagePreviews images={images} />
            <Separator />
            <div className="flex justify-between text-sm">
              <span>{service.price_is_from ? "Starting price" : "Service total"}</span>
              <span className="text-lg font-semibold">{money(service.price)}</span>
            </div>
          </div>
        </CardContent>
      </Card>
      {profile.sends_texts && (
        <div className="flex items-start gap-3">
          <Checkbox
            id="sms-consent"
            checked={consent}
            onCheckedChange={(checked) => onConsent(checked === true)}
            disabled={submitting || bookingSent}
            aria-describedby="sms-consent-terms"
            className="mt-1 size-5"
          />
          <div>
            <Label htmlFor="sms-consent" className="cursor-pointer text-sm leading-6">
              Consent to SMS communications
            </Label>
            {/* Carrier (A2P 10DLC) review expects sender, purpose, frequency, rates, and opt-out. */}
            <p id="sms-consent-terms" className="mt-2 text-xs leading-6 text-muted-foreground">
              By checking this box, you agree to receive text messages about this appointment from{" "}
              {profile.display_name} through BlendIQ at the phone number you provided. Message
              frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for
              help. Check the box to continue. <PrivacyLink />
            </p>
          </div>
        </div>
      )}
      <Alert>
        <Info />
        <AlertTitle>Your stylist will review your request</AlertTitle>
        <AlertDescription>
          {profile.sends_texts ? (
            "You’ll get a text when they confirm it, move it to another time, or can’t take it."
          ) : (
            <>
              {profile.display_name} will email or text you when they confirm it, move it to another
              time, or can’t take it. <PrivacyLink />
            </>
          )}
        </AlertDescription>
      </Alert>
      {error && (
        <Alert variant="destructive">
          <AlertTitle>
            {bookingSent
              ? "Your booking is requested. Let’s finish your photos."
              : "Your request couldn’t be sent"}
          </AlertTitle>
          <AlertDescription>
            {error}
            {!bookingSent && (
              <Button variant="outline" onClick={onChangeTime} className="mt-3 h-10">
                Choose another time
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}
      <div className="flex gap-3">
        <Button
          variant="outline"
          disabled={submitting || bookingSent}
          onClick={onEdit}
          className="h-11 flex-1"
        >
          Edit
        </Button>
        <Button
          disabled={submitting || (profile.sends_texts && !consent)}
          onClick={onConfirm}
          className="h-11 flex-2"
        >
          {submitting && <LoaderCircle className="animate-spin" />}
          {submitting
            ? bookingSent
              ? "Uploading photos…"
              : "Sending request…"
            : bookingSent
              ? "Retry photos"
              : "Confirm booking"}
        </Button>
      </div>
      {bookingSent && !submitting && (
        <Button
          variant="ghost"
          onClick={onSkipPhotos}
          className="h-auto min-h-11 w-full whitespace-normal"
        >
          Continue without remaining photos
        </Button>
      )}
    </div>
  );
}
