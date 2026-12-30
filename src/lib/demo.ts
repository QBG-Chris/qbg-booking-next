import { bookingLooks } from "./looks";
import type { PortfolioPhoto } from "./portfolio";
import type { PunchCard } from "./punch-cards";
import type { Availability, Profile, ScheduleBlock, Service, SocialLink } from "./models";

export const demoProfile: Profile = {
  id: "stylist-1",
  slug: "jane-doe",
  display_name: "Jane Doe",
  is_enabled: true,
  takes_waitlist: true,
  sends_texts: true,
  texts_waitlist: true,
  theme: "light",
  accent_color: "#765447",
  bio: "Thoughtful cuts, lived-in color, and a little time just for you. I love helping you find a look that feels like yourself.",
  phone: "+1 (555) 123-4567",
  email: "jane@example.com",
  location_address: "123 Main Street",
  location_city: "Nashville",
  location_state: "TN",
  location_zip: "37201",
};

/**
 * Jane in any look: /jane-doe-luxe, or /jane-doe-luxe-dark for its dark theme. These also have words
 * of her own.
 */
export function demoProfileFor(slug: string): Profile | null {
  if (slug === demoProfile.slug) return demoProfile;
  const look = bookingLooks.find((name) => slug.startsWith(`${demoProfile.slug}-${name}`));
  const suffix = look && slug.slice(`${demoProfile.slug}-${look}`.length);
  if (suffix !== "" && suffix !== "-dark") return null;
  return {
    ...demoProfile,
    slug,
    look,
    theme: suffix ? "dark" : "light",
    accent_color: suffix ? "#e1bcac" : demoProfile.accent_color,
    welcome_line: "By appointment in East Nashville",
    tagline: "Lived-in color for busy people.",
    book_label: "Book with Jane",
    confirmation_note: "Thank you! Come with dry hair, and bring photos you love.",
  };
}
export const demoSocialLinks: SocialLink[] = [
  { id: "instagram", platform: "instagram", url: "https://www.instagram.com/example/" },
  { id: "facebook", platform: "facebook", url: "https://www.facebook.com/example/" },
];
export const demoServices: Service[] = [
  {
    id: "cut",
    slug: "jane-doe",
    name: "Signature haircut",
    category: "Cuts & styling",
    description: "A tailored cut, wash, and finish for your everyday style.",
    duration_minutes: 60,
    price: 85,
    image_url: "/demo/menu-cut.webp",
    is_active: true,
  },
  {
    id: "color",
    slug: "jane-doe",
    name: "Lived-in color",
    category: "Color",
    description: "Soft dimension and effortless color, made just for you.",
    duration_minutes: 120,
    price: 180,
    image_url: "/demo/menu-color.webp",
    is_featured: true,
    price_is_from: true,
    is_active: true,
  },
  {
    id: "blowout",
    slug: "jane-doe",
    name: "Wash & blowout",
    category: "Cuts & styling",
    description: "A wash, a beautiful finish, and a little extra confidence.",
    duration_minutes: 30,
    price: 45,
    image_url: "/demo/menu-blowout.webp",
    is_active: true,
  },
];
/** Swatches of hair, recolored. There are no real clients in the demo. */
export const demoPortfolio: PortfolioPhoto[] = [
  { name: "blonde", caption: "Lived-in blonde", serviceId: "color" },
  { name: "copper", caption: "Copper refresh", serviceId: "color" },
  { name: "gloss", caption: "Glossy brunette", serviceId: "blowout" },
].map(({ name, ...photo }, index) => ({
  ...photo,
  id: `00000000-0000-4000-8000-00000000000${index + 1}`,
  before: `/demo/${name}-before.webp`,
  after: `/demo/${name}-after.webp`,
}));
export const demoPunchCards: PunchCard[] = [
  {
    id: "00000000-0000-4000-8000-000000000011",
    name: "Blowout card",
    punches: 9,
    reward: "free_service",
    rewardValue: null,
    services: ["Wash & blowout"],
    minSpend: null,
  },
];
export const demoAvailability: Availability[] = Array.from({ length: 7 }, (_, day) => ({
  exception_id: day + 1,
  stylist_slug: "jane-doe",
  day_of_week: day,
  start_at: "09:00",
  end_at: "17:00",
}));
export const demoScheduleBlocks: ScheduleBlock[] = [
  {
    date: null,
    start_time: "12:00:00",
    end_time: "13:00:00",
    is_daily: true,
    is_weekly: false,
    days_of_week: null,
  },
];
