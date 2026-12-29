import type { Profile } from "./models";

/**
 * A look is a complete style for a stylist's page. looks.css draws them, each in light and dark, and
 * the stylist's accent color works on all of them. Classic is how every page looked before there
 * were others. Keep the names the same as BookingLook in the app and the database's
 * booking_profiles_look_known.
 */
export const bookingLooks = ["classic", "soft", "editorial", "luxe", "bold", "natural"] as const;
export type BookingLook = (typeof bookingLooks)[number];

/**
 * How long the longest word is, so a look can keep each word of a name on one line. Counted in small
 * letters: a capital is about as wide as 1.4 of them.
 */
export const longestWord = (name: string) =>
  Math.max(
    1,
    ...name
      .split(/\s+|(?<=-)/)
      .map((word) => [...word].reduce((sum, c) => sum + (c === c.toLowerCase() ? 1 : 1.4), 0)),
  );

/** What a page says until the stylist writes their own. The app shows the same words as hints. */
export function pageWording(profile: Profile) {
  return {
    welcomeLine: profile.welcome_line || "Welcome to your stylist’s space",
    tagline: profile.tagline || "A fresh look starts here.",
    bookLabel: profile.book_label || "Book an appointment",
  };
}
