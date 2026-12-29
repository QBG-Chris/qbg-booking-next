import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Review } from "@/components/booking/review";
import { demoProfile, demoServices } from "@/lib/demo";

const review = (sends_texts: boolean, consent = false) =>
  renderToStaticMarkup(
    createElement(Review, {
      profile: { ...demoProfile, sends_texts },
      service: demoServices[0],
      date: "2099-12-20",
      time: "10:00",
      details: {
        firstName: "Alex",
        lastName: "Smith",
        email: "alex@example.com",
        phone: "5551234567",
        notes: "",
      },
      consent,
      submitting: false,
      error: "",
      images: {},
      bookingSent: false,
      onConsent: () => {},
      onEdit: () => {},
      onConfirm: () => {},
      onChangeTime: () => {},
      onSkipPhotos: () => {},
    }),
  );
/** The opening tag of the button that sends the request. */
const confirmButton = (html: string) =>
  html.slice(0, html.indexOf("Confirm booking")).split("<button").at(-1)!;

describe("what clients are told to expect", () => {
  it("asks for consent and promises a text when BlendIQ sends them", () => {
    const html = review(true);
    expect(html).toContain("Consent to SMS communications");
    expect(html).toContain("You’ll get a text when they confirm it");
    expect(confirmButton(html)).toMatch(/\sdisabled=""/);
    expect(confirmButton(review(true, true))).not.toMatch(/\sdisabled=""/);
  });
  it("promises an email or a text from a stylist who tells clients themself", () => {
    const html = review(false);
    expect(html).not.toContain("Consent to SMS communications");
    expect(html).toContain("Jane Doe will email or text you when they confirm it");
    expect(confirmButton(html)).not.toMatch(/\sdisabled=""/);
  });
});
